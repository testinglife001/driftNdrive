# cars/services/c
import subprocess
import os
import shutil
import requests # Added for downloading image in fallback

from django.conf import settings # Added for MEDIA_ROOT in fallback
from common.media_client import MediaClientError, generate_video
from common.media_prompts import cars_reel_prompt, image_to_video_prompt # Added image_to_video_prompt


def _create_local_static_video_from_image(image_url: str, output_path: str) -> str:
    """
    Downloads an image and creates a short static video from it as a fallback for image-to-video.
    """
    try:
        img_data = requests.get(image_url, timeout=10).content
        img_path = os.path.join(settings.MEDIA_ROOT, f"static_video_img_{os.path.basename(output_path)}.jpg")
        os.makedirs(os.path.dirname(img_path), exist_ok=True)
        with open(img_path, "wb") as f:
            f.write(img_data)

        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise MediaClientError("ffmpeg is not installed or not on PATH for local static video fallback.")

        cmd = [
            ffmpeg,
            "-loop", "1",
            "-i", img_path,
            "-c:v", "libx264",
            "-t", "5",
            "-pix_fmt", "yuv420p",
            "-vf", "scale=720:1280", # Ensure vertical aspect ratio
            "-y",
            output_path
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

        os.remove(img_path)
        return output_path
    except Exception as e:
        print(f"Error creating static video fallback in cars.cinematic_video_builder: {e}")
        return ""


def _build_local_cinematic_reel(images, hooks, music, output):

    inputs = []
    filters = []

    for i, img in enumerate(images):

        inputs.extend(["-loop", "1", "-t", "3", "-i", img])

        filters.append(
            f"[{i}:v]scale=1080:1920,zoompan=z='min(zoom+0.001,1.3)':d=90,setsar=1[v{i}]"
        )

    concat_inputs = "".join([f"[v{i}]" for i in range(len(images))])

    filters.append(
        f"{concat_inputs}concat=n={len(images)}:v=1:a=0[v]"
    )

    text_filters = []

    for i, text in enumerate(hooks):

        text_filters.append(
            f"drawtext=text='{text}':fontcolor=white:fontsize=70:x=(w-text_w)/2:y=150+{i*120}:enable='between(t,{i*2},{i*2+3})'"
        )

    filter_complex = ";".join(filters) + f";[v]{','.join(text_filters)}[vout]"

    cmd = [
        "ffmpeg",
        *inputs,
        "-i",
        music,
        "-filter_complex",
        filter_complex,
        "-map",
        "[vout]",
        "-map",
        f"{len(images)}:a",
        "-shortest",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        output,
    ]

    subprocess.run(cmd, check=True)
    return output


def build_cinematic_reel(images, hooks, music, output, image_url: str = ""):
    if image_url:
        prompt = image_to_video_prompt(images[0] if images else "") # Assuming first image is relevant for prompt
        fallback_func = lambda: _create_local_static_video_from_image(image_url, output)
    else:
        prompt = cars_reel_prompt(images, hooks, format_name="cinematic vertical 9:16 reel")
        fallback_func = lambda: _build_local_cinematic_reel(images, hooks, music, output)

    result = generate_video(
        prompt,
        aspect_ratio="9:16",
        output_path=output,
        image_url=image_url,
        fallback=fallback_func,
    )
    return result.get("path") or output


