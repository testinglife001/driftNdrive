import os
import shutil
import subprocess
from io import BytesIO

from django.conf import settings
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw

from common.media_client import MediaClientError, generate_image, generate_video


DEFAULT_PROMPT = (
    "Create a polished automotive social media creative for a Japanese import car dealer in Dhaka. "
    "Premium showroom lighting, realistic vehicle proportions, clean negative space for text overlay, "
    "no fake logos, no unreadable generated text."
)


class Command(BaseCommand):
    help = "Test media providers separately: Gemini image, Hugging Face image/video, fal image/video, Replicate image/video, and local PIL/ffmpeg fallback."

    def add_arguments(self, parser):
        parser.add_argument(
            "--provider",
            default="all",
            choices=["all", "gemini_image", "fal", "replicate", "huggingface", "local"],
            help="Provider to test. Default: all.",
        )
        parser.add_argument(
            "--media",
            default="all",
            choices=["all", "image", "video"],
            help="Media type to test. Default: all.",
        )
        parser.add_argument("--prompt", default=DEFAULT_PROMPT, help="Prompt used for external provider tests.")
        parser.add_argument(
            "--output-dir",
            default="self_tests/media",
            help="Output directory relative to MEDIA_ROOT unless absolute.",
        )

    def handle(self, *args, **options):
        output_dir = self._resolve_output_dir(options["output_dir"])
        os.makedirs(output_dir, exist_ok=True)

        providers = self._selected_providers(options["provider"])
        media_types = self._selected_media(options["media"])

        self.stdout.write(f"Output directory: {output_dir}")
        self.stdout.write(f"Providers: {', '.join(providers)}")
        self.stdout.write(f"Media: {', '.join(media_types)}")

        results = []
        for provider in providers:
            for media_type in media_types:
                if provider == "gemini_image" and media_type == "video":
                    results.append(("SKIP", provider, media_type, "Gemini image provider is not a video provider."))
                    continue
                status, message = self._run_one(provider, media_type, options["prompt"], output_dir)
                results.append((status, provider, media_type, message))

        self.stdout.write("")
        self.stdout.write("Media self-test results:")
        failed = 0
        for status, provider, media_type, message in results:
            line = f"[{status}] {provider} {media_type}: {message}"
            if status == "PASS":
                self.stdout.write(self.style.SUCCESS(line))
            elif status == "FALLBACK_USED":
                self.stdout.write(self.style.WARNING(line))
            elif status == "SKIP":
                self.stdout.write(self.style.WARNING(line))
            else:
                failed += 1
                self.stdout.write(self.style.ERROR(line))

        if failed:
            raise SystemExit(1)

    def _selected_providers(self, provider):
        if provider == "all":
            return ["gemini_image", "huggingface", "fal", "replicate", "local"]
        return [provider]

    def _selected_media(self, media):
        if media == "all":
            return ["image", "video"]
        return [media]

    def _resolve_output_dir(self, value):
        if os.path.isabs(value):
            return value
        return os.path.join(settings.MEDIA_ROOT, value)

    def _run_one(self, provider, media_type, prompt, output_dir):
        try:
            if media_type == "image":
                return self._test_image(provider, prompt, output_dir)
            return self._test_video(provider, prompt, output_dir)
        except MediaClientError as exc:
            return "FAIL", str(exc)
        except Exception as exc:
            return "FAIL", f"{type(exc).__name__}: {exc}"

    def _test_image(self, provider, prompt, output_dir):
        result = generate_image(
            prompt,
            aspect_ratio="1:1",
            fallback=self._local_image,
            providers=[provider],
        )
        image = result.get("image")
        if not image:
            return "FAIL", "Provider returned no image buffer."
        path = os.path.join(output_dir, f"{provider}_image.jpg")
        self._write_buffer(image, path)
        if result.get("fallback_provider") == "local":
            return "FALLBACK_USED", f"Saved {path} after provider failure"
        return "PASS", f"Saved {path}"

    def _test_video(self, provider, prompt, output_dir):
        output_path = os.path.join(output_dir, f"{provider}_video.mp4")
        result = generate_video(
            prompt,
            aspect_ratio="9:16",
            output_path=output_path,
            fallback=lambda: self._local_video(output_path),
            providers=[provider],
        )
        path = result.get("path") or output_path
        if not os.path.exists(path):
            return "FAIL", "Provider returned no local video path."
        if result.get("fallback_provider") == "local":
            return "FALLBACK_USED", f"Saved {path} after provider failure"
        return "PASS", f"Saved {path}"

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
        draw.text((110, 500), "Media self-test image", fill=(220, 220, 220))
        buffer = BytesIO()
        image.save(buffer, format="JPEG", quality=90)
        buffer.seek(0)
        return buffer

    def _local_video(self, output_path):
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise MediaClientError("ffmpeg is not installed or not on PATH.")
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
