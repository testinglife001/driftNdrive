# cars/services/video_generator.py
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
        print(f"Error creating static video fallback in cars.video_generator: {e}")
        return ""


def _create_local_car_reel(images, output):
    temp_dir = os.path.join(os.path.dirname(output) or ".", "car_reel_frames")
    os.makedirs(temp_dir, exist_ok=True)
    frame_paths = []
    for i, img in enumerate(images):
        frame_path = os.path.join(temp_dir, f"frame_{i:03d}.jpg")
        shutil.copyfile(img, frame_path)
        frame_paths.append(frame_path)

    cmd = [
        "ffmpeg",
        "-y",
        "-framerate", "1/2",
        "-i", os.path.join(temp_dir, "frame_%03d.jpg"),
        "-vf",
        "scale=1080:1920,zoompan=z='min(zoom+0.0015,1.5)':d=125",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        output
    ]

    subprocess.run(cmd, check=True)

    for frame_path in frame_paths:
        try:
            os.remove(frame_path)
        except OSError:
            pass
    try:
        os.rmdir(temp_dir)
    except OSError:
        pass
    return output


def create_car_reel(images, output, image_url: str = ""):
    if image_url:
        prompt = image_to_video_prompt(images[0] if images else "") # Assuming first image is relevant for prompt
        fallback_func = lambda: _create_local_static_video_from_image(image_url, output)
    else:
        prompt = cars_reel_prompt(images)
        fallback_func = lambda: _create_local_car_reel(images, output)
    
    result = generate_video(
        prompt,
        aspect_ratio="9:16",
        output_path=output,
        image_url=image_url,
        fallback=fallback_func,
    )
    return result.get("path") or output
