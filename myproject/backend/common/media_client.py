import base64
import logging
import mimetypes
import os
import threading
import time
from io import BytesIO
from typing import Callable

import requests
from django.conf import settings

from common.ai_client import get_rotated_gemini_keys

logger = logging.getLogger(__name__)


class MediaClientError(Exception):
    pass


_rotation_lock = threading.Lock()
_rotation_index = 0


def _dedupe(values: list[str]) -> list[str]:
    return list(dict.fromkeys([v.strip().lower() for v in values if (v or "").strip()]))


def _rotated(values: list[str]) -> list[str]:
    if not values:
        return []
    global _rotation_index
    with _rotation_lock:
        start = _rotation_index % len(values)
        _rotation_index += 1
    return values[start:] + values[:start]


def _configured_order(name: str, default: list[str]) -> list[str]:
    configured = getattr(settings, name, default)
    if isinstance(configured, str):
        configured = configured.split(",")
    providers = _dedupe(list(configured))
    return providers or default


def _configured_models(name: str, default: list[str]) -> list[str]:
    configured = getattr(settings, name, default)
    if isinstance(configured, str):
        configured = configured.split(",")
    values = []
    for value in configured or []:
        raw = str(value or "").strip()
        if raw:
            values.append(raw)
    return _dedupe(values or default)


def _provider_order(media_type: str = "") -> list[str]:
    if media_type == "image":
        return _configured_order("MEDIA_IMAGE_PROVIDER_ORDER", ["gemini_image", "huggingface", "fal", "replicate", "local"])
    if media_type == "video":
        return _configured_order("MEDIA_VIDEO_PROVIDER_ORDER", ["huggingface", "fal", "replicate", "local"])
    return _configured_order("MEDIA_PROVIDER_ORDER", ["gemini_image", "huggingface", "fal", "replicate", "local"])


def _rotated_provider_order(media_type: str = "") -> list[str]:
    providers = _provider_order(media_type)
    fallbacks = [provider for provider in providers if provider == "local"]
    external = [provider for provider in providers if provider != "local"]
    return _rotated(external) + fallbacks


def _as_buffer(data) -> BytesIO | None:
    if data is None:
        return None
    if isinstance(data, BytesIO):
        data.seek(0)
        return data
    if isinstance(data, (bytes, bytearray)):
        buf = BytesIO(bytes(data))
        buf.seek(0)
        return buf
    if isinstance(data, str):
        raw = data
        if "," in raw and raw.lower().startswith("data:"):
            raw = raw.split(",", 1)[1]
        buf = BytesIO(base64.b64decode(raw))
        buf.seek(0)
        return buf
    return None


def _extract_gemini_image(response) -> BytesIO | None:
    parts = []
    candidates = getattr(response, "candidates", None) or []
    for candidate in candidates:
        content = getattr(candidate, "content", None)
        parts.extend(getattr(content, "parts", None) or [])

    parts.extend(getattr(response, "parts", None) or [])
    for part in parts:
        try:
            image_obj = part.as_image()
            if image_obj:
                buf = BytesIO()
                image_obj.save(buf, format="PNG")
                buf.seek(0)
                return buf
        except Exception:
            pass

        inline = getattr(part, "inline_data", None)
        if not inline:
            continue
        data = getattr(inline, "data", None)
        if isinstance(inline, dict):
            data = inline.get("data")
        image = _as_buffer(data)
        if image:
            return image
    return None


def _gemini_image_models() -> list[str]:
    configured = getattr(settings, "GEMINI_IMAGE_MODELS", "") or ""
    if isinstance(configured, str):
        candidates = [part.strip() for part in configured.split(",") if part.strip()]
    else:
        candidates = [str(part).strip() for part in configured if str(part).strip()]

    base_model = (getattr(settings, "GEMINI_IMAGE_MODEL", "") or "gemini-2.5-flash-image").strip()
    candidates = [
        base_model,
        *candidates,
        "gemini-3.1-flash-image-preview",
        "gemini-3-pro-image-preview",
        "gemini-2.5-flash-image",
    ]
    return _dedupe(candidates)


def _normalize_replicate_ref(model_ref: str) -> str:
    ref = (model_ref or "").strip()
    if not ref:
        return ""
    if ref.startswith("https://") or ref.startswith("http://"):
        ref = ref.rstrip("/")
        if "/versions/" in ref:
            return ref.rsplit("/versions/", 1)[-1].strip()
        if "/models/" in ref:
            return ref.split("/models/", 1)[-1].strip()
        return ref.rsplit("replicate.com/", 1)[-1].strip()
    return ref


def _generate_gemini_image(prompt: str, aspect_ratio: str) -> dict:
    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        raise MediaClientError(f"Gemini image SDK import failed: {exc}") from exc

    last_exc: Exception | None = None
    models = _gemini_image_models()
    for api_key in get_rotated_gemini_keys():
        for model in models:
            try:
                client = genai.Client(api_key=api_key)
                response = client.models.generate_content(model=model, contents=[prompt])
                image = _extract_gemini_image(response)
                if image:
                    return {"provider": "gemini_image", "model": model, "image": image, "url": ""}
                last_exc = MediaClientError("Gemini returned no inline image data.")
            except Exception as exc:
                last_exc = exc
                logger.warning("[media_client] Gemini image failed; trying next model/key: %s", exc)
    raise MediaClientError(f"Gemini image generation failed: {last_exc}")


def _download_result_url(url: str) -> BytesIO:
    timeout = int(getattr(settings, "MEDIA_REQUEST_TIMEOUT", 90) or 90)
    resp = requests.get(url, timeout=timeout)
    resp.raise_for_status()
    return _as_buffer(resp.content)


def _download_result_to_path(url: str, output_path: str) -> str:
    timeout = int(getattr(settings, "MEDIA_REQUEST_TIMEOUT", 90) or 90)
    resp = requests.get(url, timeout=timeout, stream=True)
    resp.raise_for_status()
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "wb") as fh:
        for chunk in resp.iter_content(chunk_size=1024 * 1024):
            if chunk:
                fh.write(chunk)
    return output_path


def _pick_result_url(payload: dict) -> str:
    for key in ("image", "video"):
        value = payload.get(key)
        if isinstance(value, str):
            return value
        if isinstance(value, dict) and value.get("url"):
            return value["url"]

    for key in ("images", "videos", "output"):
        value = payload.get(key)
        if isinstance(value, str):
            return value
        if isinstance(value, list) and value:
            first = value[0]
            if isinstance(first, str):
                return first
            if isinstance(first, dict) and first.get("url"):
                return first["url"]
    return ""


def _fal_keys() -> list[str]:
    keys = []
    single_key = (getattr(settings, "FAL_KEY", "") or "").strip()
    if single_key:
        keys.append(single_key)
    keys.extend(list(getattr(settings, "FAL_KEYS", []) or []))
    return _dedupe(keys)


def _replicate_keys() -> list[str]:
    keys = []
    single_key = (getattr(settings, "REPLICATE_API_TOKEN", "") or "").strip()
    if single_key:
        keys.append(single_key)
    keys.extend(list(getattr(settings, "REPLICATE_API_TOKENS", []) or []))
    return _dedupe(keys)


def _huggingface_keys() -> list[str]:
    keys = []
    single_key = (getattr(settings, "HUGGINGFACE_API_TOKEN", "") or "").strip()
    if single_key:
        keys.append(single_key)
    keys.extend(list(getattr(settings, "HUGGINGFACE_API_TOKENS", []) or []))
    return _dedupe(keys)


def _generate_fal(prompt: str, media_type: str, aspect_ratio: str, image_url: str = "") -> dict:
    keys = _fal_keys()
    if not keys:
        raise MediaClientError("FAL_KEY/FAL_KEYS are missing.")

    model_candidates = _configured_models(
        "FAL_IMAGE_MODEL" if media_type == "image" else "FAL_VIDEO_MODEL",
        [],
    )
    if not model_candidates:
        model_candidates = [
            "fal-ai/flux/schnell" if media_type == "image" else ("fal-ai/luma-dream-machine" if image_url else "fal-ai/kling-video/v1/standard/text-to-video")
        ]

    timeout = int(getattr(settings, "MEDIA_REQUEST_TIMEOUT", 180) or 180)
    last_exc: Exception | None = None
    for api_key in _rotated([{"key": k} for k in keys]):
        for model in model_candidates:
            try:
                endpoint = f"https://fal.run/{model}"
                payload = {"prompt": prompt}
                if media_type == "image":
                    payload["aspect_ratio"] = aspect_ratio
                else:
                    if image_url:
                        payload["image_url"] = image_url
                    else:
                        payload["aspect_ratio"] = aspect_ratio

                resp = requests.post(
                    endpoint,
                    headers={"Authorization": f"Key {api_key['key']}", "Content-Type": "application/json"},
                    json=payload,
                    timeout=timeout,
                )
                data = resp.json()
                if resp.status_code >= 400:
                    raise MediaClientError(f"fal {model} HTTP {resp.status_code} error: {data}")
                url = _pick_result_url(data)
                image = _download_result_url(url) if media_type == "image" and url else None
                return {"provider": "fal", "model": model, "image": image, "url": url, "raw": data}
            except Exception as exc:
                last_exc = exc
                logger.warning("[media_client] Fal model/key failed, trying next: %s", exc)
                continue
    raise MediaClientError(f"Fal generation failed across all keys: {last_exc}")


def _generate_replicate(prompt: str, media_type: str, aspect_ratio: str, image_url: str = "") -> dict:
    keys = _replicate_keys()
    if not keys:
        raise MediaClientError("REPLICATE_API_TOKEN/REPLICATE_API_TOKENS are missing.")

    model_candidates = _configured_models(
        "REPLICATE_IMAGE_VERSION" if media_type == "image" else "REPLICATE_VIDEO_VERSION",
        [],
    )
    if not model_candidates:
        model_candidates = [
            "black-forest-labs/flux-schnell"
            if media_type == "image"
            else ("lucataco/luma-dream-machine" if image_url else "lucataco/animate-diff:be05cde2")
        ]
    model_candidates = [_normalize_replicate_ref(model_ref) for model_ref in model_candidates]
    model_candidates = [model_ref for model_ref in model_candidates if model_ref]

    timeout = int(getattr(settings, "MEDIA_REQUEST_TIMEOUT", 300) or 300)
    replicate_input = {"prompt": prompt}
    if media_type == "image":
        replicate_input["aspect_ratio"] = aspect_ratio
    else:
        if image_url:
            replicate_input["image"] = image_url
        else:
            replicate_input["aspect_ratio"] = aspect_ratio

    last_exc: Exception | None = None
    for token_item in _rotated([{"token": t} for t in keys]):
        token = token_item["token"]
        for model_ref in model_candidates:
            try:
                headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json", "Prefer": "wait"}
                payload = {"input": replicate_input}
                if "/" in model_ref and ":" not in model_ref and len(model_ref) != 64:
                    owner, name = model_ref.split("/", 1)
                    endpoint = f"https://api.replicate.com/v1/models/{owner}/{name}/predictions"
                else:
                    endpoint = "https://api.replicate.com/v1/predictions"
                    payload["version"] = model_ref

                resp = requests.post(endpoint, headers=headers, json=payload, timeout=timeout)
                data = resp.json()
                if resp.status_code >= 400:
                    raise MediaClientError(f"Replicate {model_ref} HTTP {resp.status_code} error: {data}")

                poll_url = ((data.get("urls") or {}).get("get") or "").strip()
                status = data.get("status")
                deadline = time.time() + timeout
                while poll_url and status not in {"succeeded", "failed", "canceled"} and time.time() < deadline:
                    time.sleep(5)
                    poll_resp = requests.get(
                        poll_url,
                        headers={"Authorization": f"Bearer {token}"},
                        timeout=timeout,
                    )
                    data = poll_resp.json()
                    if poll_resp.status_code >= 400:
                        raise MediaClientError(f"Replicate {model_ref} poll HTTP {poll_resp.status_code} error: {data}")
                    status = data.get("status")

                if status in {"failed", "canceled"}:
                    raise MediaClientError(f"Replicate {model_ref} ended with status {status}: {data.get('error')}")

                output = data.get("output")
                url = output[0] if isinstance(output, list) and output else output if isinstance(output, str) else ""
                image = _download_result_url(url) if media_type == "image" and url else None
                return {"provider": "replicate", "model": model_ref, "image": image, "url": url, "raw": data}
            except Exception as exc:
                last_exc = exc
                logger.warning("[media_client] Replicate token/model failed, trying next: %s", exc)
                continue
    raise MediaClientError(f"Replicate generation failed across all tokens: {last_exc}")


def _generate_huggingface(prompt: str, media_type: str, aspect_ratio: str, image_url: str = "") -> dict:
    keys = _huggingface_keys()
    if not keys:
        raise MediaClientError("HUGGINGFACE_API_TOKEN/HUGGINGFACE_API_TOKENS are missing.")

    model_candidates = _configured_models(
        "HUGGINGFACE_IMAGE_MODEL" if media_type == "image" else "HUGGINGFACE_VIDEO_MODEL",
        [],
    )
    if not model_candidates:
        model_candidates = [
            "stabilityai/stable-diffusion-xl-base-1.0" if media_type == "image" else "damo-vilab/text-to-video-ms-1.7b"
        ]

    timeout = int(getattr(settings, "MEDIA_REQUEST_TIMEOUT", 180) or 180)
    last_exc: Exception | None = None
    for token_item in _rotated([{"token": t} for t in keys]):
        token = token_item["token"]
        for model in model_candidates:
            try:
                resp = requests.post(
                    f"https://api-inference.huggingface.co/models/{model}",
                    headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                    json={"inputs": prompt, "parameters": {"aspect_ratio": aspect_ratio}},
                    timeout=timeout,
                )
                content_type = resp.headers.get("content-type", "")
                if resp.status_code >= 400:
                    try:
                        error = resp.json()
                    except Exception:
                        error = resp.text[:1000]
                    raise MediaClientError(f"Hugging Face {model} HTTP {resp.status_code} error: {error}")
                if media_type == "image" and content_type.startswith("image/"):
                    return {"provider": "huggingface", "model": model, "image": _as_buffer(resp.content), "url": ""}
                if media_type == "video" and content_type.startswith("video/"):
                    return {"provider": "huggingface", "model": model, "video": _as_buffer(resp.content), "url": ""}
                try:
                    data = resp.json()
                except Exception as exc:
                    raise MediaClientError(f"Hugging Face {model} returned unsupported content type {content_type}") from exc
                url = _pick_result_url(data if isinstance(data, dict) else {"output": data})
                image = _download_result_url(url) if media_type == "image" and url else None
                return {"provider": "huggingface", "model": model, "image": image, "url": url, "raw": data}
            except Exception as exc:
                last_exc = exc
                logger.warning("[media_client] Hugging Face token/model failed, trying next: %s", exc)
                continue
    raise MediaClientError(f"Hugging Face generation failed across all tokens: {last_exc}")


def generate_image(
    prompt: str,
    *,
    aspect_ratio: str = "1:1",
    fallback: Callable[[], BytesIO | bytes | str | None] | None = None,
    providers: list[str] | None = None,
) -> dict:
    last_exc: Exception | None = None
    provider_order = providers if providers is not None else _rotated_provider_order("image")
    for provider in provider_order:
        try:
            if provider in {"gemini", "gemini_image"}:
                return _generate_gemini_image(prompt, aspect_ratio)
            if provider == "fal":
                return _generate_fal(prompt, "image", aspect_ratio)
            if provider == "replicate":
                return _generate_replicate(prompt, "image", aspect_ratio)
            if provider in {"huggingface", "hf"}:
                return _generate_huggingface(prompt, "image", aspect_ratio)
            if provider == "local" and fallback:
                image = _as_buffer(fallback())
                if image:
                    return {"provider": "local", "model": "pil", "image": image, "url": ""}
                raise MediaClientError("Local image fallback returned no image.")
        except Exception as exc:
            last_exc = exc
            logger.warning("[media_client] %s image provider failed: %s", provider, exc)
            continue
    if fallback:
        try:
            image = _as_buffer(fallback())
            if image:
                return {
                    "provider": provider_order[0] if provider_order else "unknown",
                    "fallback_provider": "local",
                    "model": "pil",
                    "image": image,
                    "url": "",
                }
        except Exception as exc:
            last_exc = exc
    raise MediaClientError(f"Image generation failed across media providers: {last_exc}") from last_exc


def generate_video(
    prompt: str,
    *,
    aspect_ratio: str = "9:16",
    image_url: str = "",
    output_path: str = "",
    fallback: Callable[[], str | None] | None = None,
    providers: list[str] | None = None,
) -> dict:
    last_exc: Exception | None = None
    provider_order = providers if providers is not None else _rotated_provider_order("video")
    for provider in provider_order:
        try:
            if provider in {"gemini", "gemini_image"}:
                raise MediaClientError("Gemini image provider does not generate video in this client.")
            if provider == "fal":
                result = _generate_fal(prompt, "video", aspect_ratio, image_url=image_url)
                if output_path and result.get("url"):
                    result["path"] = _download_result_to_path(result["url"], output_path)
                return result
            if provider == "replicate":
                result = _generate_replicate(prompt, "video", aspect_ratio, image_url=image_url)
                if output_path and result.get("url"):
                    result["path"] = _download_result_to_path(result["url"], output_path)
                return result
            if provider in {"huggingface", "hf"}:
                result = _generate_huggingface(prompt, "video", aspect_ratio, image_url=image_url)
                if output_path:
                    if result.get("url"):
                        result["path"] = _download_result_to_path(result["url"], output_path)
                    elif result.get("video"):
                        video = _as_buffer(result["video"])
                        with open(output_path, "wb") as fh:
                            fh.write(video.read())
                        result["path"] = output_path
                return result
            if provider == "local" and fallback:
                path = fallback()
                if path:
                    content_type = mimetypes.guess_type(path)[0] or "video/mp4"
                    return {"provider": "local", "model": "ffmpeg", "path": path, "url": "", "content_type": content_type}
                raise MediaClientError("Local video fallback returned no path.")
        except Exception as exc:
            last_exc = exc
            logger.warning("[media_client] %s video provider failed: %s", provider, exc)
            continue
    if fallback:
        try:
            path = fallback()
            if path:
                content_type = mimetypes.guess_type(path)[0] or "video/mp4"
                return {
                    "provider": provider_order[0] if provider_order else "unknown",
                    "fallback_provider": "local",
                    "model": "ffmpeg",
                    "path": path,
                    "url": "",
                    "content_type": content_type,
                }
        except Exception as exc:
            last_exc = exc
    raise MediaClientError(f"Video generation failed across media providers: {last_exc}") from last_exc
