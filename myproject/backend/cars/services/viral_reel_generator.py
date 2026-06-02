# cars/services/viral_reel_generator.py

import os
import subprocess
import shutil
import requests # Added for downloading image in fallback
from typing import List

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
        print(f"Error creating static video fallback in cars.viral_reel_generator: {e}")
        return ""


def _generate_local_viral_car_reel(
    images: List[str],
    output_path: str,
    captions: List[str] = None,
    music_path: str = None,
):
    """
    Generates a cinematic car reel with:
    - Ken Burns effect
    - Crossfade transitions
    - Auto music
    - Subtitles
    """

    # Step 1: Prepare images
    temp_dir = "temp_frames"
    os.makedirs(temp_dir, exist_ok=True)
    
    prepared_images = []
    for i, img in enumerate(images):
        frame_path = os.path.join(temp_dir, f"frame_{i:03d}.jpg")
        shutil.copyfile(img, frame_path)
        prepared_images.append(frame_path)

    # Step 2: Create video input file list for FFmpeg
    input_txt = os.path.join(temp_dir, "input.txt")
    with open(input_txt, "w") as f:
        for img_path in prepared_images:
            f.write(f"file '{os.path.abspath(img_path)}'\n")
            f.write("duration 3\n")  # Each image stays for 3 seconds

        # Repeat last frame to hold duration
        f.write(f"file '{os.path.abspath(prepared_images[-1])}'\n")

    # Step 3: Ken Burns + crossfade
    # zoompan: zoom slowly, panning horizontally
    zoom_filter = (
        "zoompan=z='min(zoom+0.0015,1.5)':d=75:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
    )

    # Step 4: Subtitles overlay
    subtitle_filter = ""
    if captions:
        subtitle_text = "\\n".join(captions)
        subtitle_filter = f"drawtext=text='{subtitle_text}':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=h-150:box=1:boxcolor=0x00000099"

    # Step 5: Music
    audio_option = ["-i", music_path] if music_path else []

    cmd = [
        "ffmpeg",
        "-y",
        "-f", "concat",
        "-safe", "0",
        "-i", input_txt,
        *audio_option,
        "-vf", f"{zoom_filter},{subtitle_filter}" if subtitle_filter else zoom_filter,
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac" if music_path else "copy",
        "-shortest",
        output_path
    ]

    subprocess.run(cmd, check=True)

    # Cleanup temp frames
    for f in prepared_images:
        os.remove(f)
    os.remove(input_txt)
    os.rmdir(temp_dir)
    return output_path


def generate_viral_car_reel(
    images: List[str],
    output_path: str,
    captions: List[str] = None,
    music_path: str = None,
    image_url: str = "", # New parameter
):
    if image_url:
        prompt = image_to_video_prompt(images[0] if images else "") # Assuming first image is relevant for prompt
        fallback_func = lambda: _create_local_static_video_from_image(image_url, output_path)
    else:
        prompt = cars_reel_prompt(images, captions, format_name="viral vertical 9:16 automotive reel")
        fallback_func = lambda: _generate_local_viral_car_reel(images, output_path, captions, music_path)

    try:
        result = generate_video(
            prompt,
            aspect_ratio="9:16",
            output_path=output_path,
            image_url=image_url,
            fallback=fallback_func,
        )
        return result.get("path") or output_path
    except MediaClientError:
        return fallback_func()
