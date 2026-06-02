import os
import re
import shutil
from io import BytesIO

from django.conf import settings
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw

from common.media_client import (
    MediaClientError,
    _generate_fal,
    _generate_gemini_image,
    _generate_huggingface,
    _generate_replicate,
    generate_image,
    generate_video,
)


DEFAULT_PROMPT = (
    "Create a polished automotive social media creative for a Japanese import car dealer in Dhaka. "
    "Premium showroom lighting, realistic vehicle proportions, clean negative space for text overlay, "
    "no fake logos, no unreadable generated text."
)


class Command(BaseCommand):
    help = "Print a provider diagnostics report for media generation keys, models, first HTTP failures, fallback usage, and publishability."

    def add_arguments(self, parser):
        parser.add_argument(
            "--provider",
            default="all",
            choices=["all", "gemini_image", "huggingface", "fal", "replicate", "local"],
            help="Provider to inspect. Default: all.",
        )
        parser.add_argument(
            "--media",
            default="all",
            choices=["all", "image", "video"],
            help="Media type to inspect. Default: all.",
        )
        parser.add_argument("--prompt", default=DEFAULT_PROMPT, help="Prompt used for the diagnostics probe.")

    def handle(self, *args, **options):
        providers = self._selected_providers(options["provider"])
        media_types = self._selected_media(options["media"])

        self.stdout.write("Media provider diagnostics")
        self.stdout.write(f"Providers: {', '.join(providers)}")
        self.stdout.write(f"Media: {', '.join(media_types)}")
        self.stdout.write("")

        rows = []
        for provider in providers:
            for media_type in media_types:
                if provider == "gemini_image" and media_type == "video":
                    rows.append(
                        {
                            "provider": provider,
                            "media": media_type,
                            "key_present": self._key_present(provider),
                            "models": self._models_for(provider, media_type),
                            "first_http_status": "SKIP",
                            "fallback_used": False,
                            "publishable": False,
                            "notes": "Gemini image is image-only.",
                        }
                    )
                    continue
                rows.append(self._diagnose_one(provider, media_type, options["prompt"]))

        for row in rows:
            self.stdout.write(
                f"{row['provider']} {row['media']}: "
                f"key_present={row['key_present']} "
                f"models={row['models']} "
                f"first_http_status={row['first_http_status']} "
                f"fallback_used={row['fallback_used']} "
                f"publishable={row['publishable']}"
                + (f" notes={row['notes']}" if row.get("notes") else "")
            )

        self.stdout.write("")
        self.stdout.write("Legend:")
        self.stdout.write("  publishable=True means the pipeline produced usable output, even if local fallback was used.")
        self.stdout.write("  fallback_used=True means the provider failed and the command had to fall back to local output.")

    def _selected_providers(self, provider):
        if provider == "all":
            return ["gemini_image", "huggingface", "fal", "replicate", "local"]
        return [provider]

    def _selected_media(self, media):
        if media == "all":
            return ["image", "video"]
        return [media]

    def _key_present(self, provider):
        if provider == "gemini_image":
            return bool((getattr(settings, "GEMINI_API_KEY", "") or "").strip() or (getattr(settings, "GEMINI_API_KEYS", []) or []))
        if provider == "huggingface":
            return bool((getattr(settings, "HUGGINGFACE_API_TOKEN", "") or "").strip() or (getattr(settings, "HUGGINGFACE_API_TOKENS", []) or []))
        if provider == "fal":
            return bool((getattr(settings, "FAL_KEY", "") or "").strip() or (getattr(settings, "FAL_KEYS", []) or []))
        if provider == "replicate":
            return bool((getattr(settings, "REPLICATE_API_TOKEN", "") or "").strip() or (getattr(settings, "REPLICATE_API_TOKENS", []) or []))
        return True

    def _models_for(self, provider, media_type):
        if provider == "gemini_image":
            values = self._split_models(getattr(settings, "GEMINI_IMAGE_MODEL", ""), getattr(settings, "GEMINI_IMAGE_MODELS", ""))
            return values or ["gemini-2.5-flash-image"]
        if provider == "huggingface":
            name = "HUGGINGFACE_IMAGE_MODEL" if media_type == "image" else "HUGGINGFACE_VIDEO_MODEL"
            values = self._split_models(getattr(settings, name, ""), "")
            return values or ["stabilityai/stable-diffusion-xl-base-1.0" if media_type == "image" else "nvidia/AnyFlow-FAR-Wan2.1-1.3B-Diffusers"]
        if provider == "fal":
            name = "FAL_IMAGE_MODEL" if media_type == "image" else "FAL_VIDEO_MODEL"
            values = self._split_models(getattr(settings, name, ""), "")
            return values or ["fal-ai/flux/schnell" if media_type == "image" else "fal-ai/kling-video/v1/standard/text-to-video"]
        if provider == "replicate":
            name = "REPLICATE_IMAGE_VERSION" if media_type == "image" else "REPLICATE_VIDEO_VERSION"
            values = self._split_models(getattr(settings, name, ""), "")
            return values or ["black-forest-labs/flux-schnell" if media_type == "image" else "runwayml/gen-4.5"]
        return ["local"]

    def _split_models(self, primary, extra):
        items = []
        for raw in [primary, extra]:
            if isinstance(raw, str):
                parts = raw.split(",")
            else:
                parts = list(raw or [])
            for part in parts:
                value = str(part).strip()
                if value:
                    items.append(value)
        seen = set()
        deduped = []
        for item in items:
            if item not in seen:
                deduped.append(item)
                seen.add(item)
        return deduped

    def _diagnose_one(self, provider, media_type, prompt):
        key_present = self._key_present(provider)
        models = self._models_for(provider, media_type)
        first_http_status = "n/a"
        fallback_used = False
        publishable = False
        notes = ""

        direct_error = None
        try:
            self._direct_probe(provider, media_type, prompt)
            first_http_status = "200"
        except Exception as exc:
            direct_error = str(exc)
            first_http_status = self._extract_http_status(direct_error) or "unknown"

        try:
            fallback_result = self._fallback_probe(provider, media_type, prompt)
            fallback_used = bool(fallback_result.get("fallback_provider") == "local")
            publishable = bool(
                (fallback_result.get("image") or fallback_result.get("video") or fallback_result.get("path"))
            )
        except Exception as exc:
            notes = f"fallback_failed={exc}"

        if direct_error and not fallback_used:
            notes = (notes + " " if notes else "") + f"direct_error={direct_error[:180]}"

        return {
            "provider": provider,
            "media": media_type,
            "key_present": key_present,
            "models": models,
            "first_http_status": first_http_status,
            "fallback_used": fallback_used,
            "publishable": publishable,
            "notes": notes,
        }

    def _extract_http_status(self, text):
        match = re.search(r"\bHTTP\s+(\d{3})\b", text or "")
        if match:
            return match.group(1)
        match = re.search(r"\b(4\d\d|5\d\d|429)\b", text or "")
        if match:
            return match.group(1)
        return ""

    def _direct_probe(self, provider, media_type, prompt):
        aspect_ratio = "1:1" if media_type == "image" else "9:16"
        image_url = ""
        if provider == "gemini_image":
            if media_type != "image":
                raise MediaClientError("Gemini image is image-only.")
            return _generate_gemini_image(prompt, aspect_ratio)
        if provider == "huggingface":
            return _generate_huggingface(prompt, media_type, aspect_ratio, image_url=image_url)
        if provider == "fal":
            return _generate_fal(prompt, media_type, aspect_ratio, image_url=image_url)
        if provider == "replicate":
            return _generate_replicate(prompt, media_type, aspect_ratio, image_url=image_url)
        if provider == "local":
            return {"provider": "local"}
        raise MediaClientError(f"Unsupported provider: {provider}")

    def _fallback_probe(self, provider, media_type, prompt):
        diagnostics_root = os.path.join(settings.MEDIA_ROOT, "provider_diagnostics")
        os.makedirs(diagnostics_root, exist_ok=True)

        if media_type == "image":
            output = os.path.join(diagnostics_root, f"{provider}_{media_type}.jpg")
            result = generate_image(prompt, aspect_ratio="1:1", fallback=self._local_image, providers=[provider])
            image = result.get("image")
            if image:
                self._write_buffer(image, output)
            return result

        output = os.path.join(diagnostics_root, f"{provider}_{media_type}.mp4")
        result = generate_video(
            prompt,
            aspect_ratio="9:16",
            output_path=output,
            fallback=lambda: self._local_video(output),
            providers=[provider],
        )
        return result

    def _write_buffer(self, buffer, path):
        if isinstance(buffer, BytesIO):
            buffer.seek(0)
            data = buffer.read()
        elif isinstance(buffer, (bytes, bytearray)):
            data = bytes(buffer)
        else:
            raise MediaClientError(f"Unsupported buffer type: {type(buffer)}")
        with open(path, "wb") as fh:
            fh.write(data)

    def _local_image(self):
        image = Image.new("RGB", (1080, 1080), (18, 24, 32))
        draw = ImageDraw.Draw(image)
        draw.rectangle([60, 60, 1020, 1020], outline=(255, 193, 7), width=8)
        draw.text((110, 430), "LOCAL PIL FALLBACK", fill=(255, 255, 255))
        draw.text((110, 500), "Provider diagnostics image", fill=(220, 220, 220))
        buffer = BytesIO()
        image.save(buffer, format="JPEG", quality=90)
        buffer.seek(0)
        return buffer

    def _local_video(self, output_path):
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise MediaClientError("ffmpeg is not installed or not on PATH.")
        import subprocess

        cmd = [
            ffmpeg,
            "-f",
            "lavfi",
            "-i",
            "color=c=0x121820:s=720x1280:d=2",
            "-vf",
            "drawtext=text='LOCAL FFMPEG FALLBACK':fontcolor=white:fontsize=44:x=(w-text_w)/2:y=(h-text_h)/2",
            "-pix_fmt",
            "yuv420p",
            "-y",
            output_path,
        ]
        completed = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if completed.returncode != 0:
            raise MediaClientError(completed.stderr[-1000:])
        return output_path
