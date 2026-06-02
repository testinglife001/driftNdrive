# 📁 automobile/services/video_generator.py
import os
import requests
import subprocess
import shutil
from django.conf import settings
import cloudinary.uploader
from common.media_client import MediaClientError, generate_video as generate_media_video
from common.media_prompts import automotive_reel_prompt, image_to_video_prompt
import uuid

def download_and_create_static_video(image_url: str, output_path: str) -> str:
    """
    Downloads an image and creates a short static video from it as a fallback.
    """
    try:
        # Download image
        img_data = requests.get(image_url, timeout=10).content
        img_path = os.path.join(settings.MEDIA_ROOT, f"static_video_img_{uuid.uuid4()}.jpg")
        with open(img_path, "wb") as f:
            f.write(img_data)

        # Create a 5-second video from the static image
        ffmpeg = shutil.which("ffmpeg") # Use shutil.which to find ffmpeg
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

        # Clean up downloaded image
        os.remove(img_path)

        return output_path
    except Exception as e:
        print(f"Error creating static video fallback: {e}")
        return ""








# =========================
# DOWNLOAD CLOUDINARY IMAGES
# =========================
def download_images(image_urls, auto_id):
    paths = []

    for i, url in enumerate(image_urls):
        path = os.path.join(settings.MEDIA_ROOT, f"{auto_id}_{i}.jpg")

        r = requests.get(url, timeout=10)

        with open(path, "wb") as f:
            f.write(r.content)

        paths.append(path)

    return paths


# =========================
# CREATE SLIDESHOW
# =========================
def create_slideshow(auto):
    image_paths = download_images(auto.image_urls, auto.id)

    if not image_paths:
        return None

    list_file = os.path.join(settings.MEDIA_ROOT, f"list_{auto.id}.txt")

    with open(list_file, "w") as f:
        for img in image_paths:
            f.write(f"file '{img}'\n")
            f.write("duration 2\n")  # 2 sec per image

    output = os.path.join(settings.MEDIA_ROOT, f"slideshow_{auto.id}.mp4")

    subprocess.run([
        "ffmpeg",
        "-f", "concat",
        "-safe", "0",
        "-i", list_file,
        "-vf", "scale=1080:1920,format=yuv420p",
        "-pix_fmt", "yuv420p",
        "-y",
        output
    ])

    return output


# =========================
# ADD TEXT OVERLAY
# =========================
def add_text_overlay(auto, video_path):
    output = os.path.join(settings.MEDIA_ROOT, f"text_{auto.id}.mp4")

    text = auto.title.replace(":", "\\:")

    cmd = [
        "ffmpeg",
        "-i", video_path,
        "-vf",
        f"drawtext=text='{text}':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=100:box=1:boxcolor=black@0.5",
        "-y",
        output
    ]

    subprocess.run(cmd)

    return output


# =========================
# ADD MUSIC
# =========================
def add_music(video_path, auto_id):
    output = os.path.join(settings.MEDIA_ROOT, f"final_{auto_id}.mp4")

    music = os.path.join(settings.MEDIA_ROOT, "music.mp3")

    if not os.path.exists(music):
        return video_path

    subprocess.run([
        "ffmpeg",
        "-i", video_path,
        "-i", music,
        "-map", "0:v",
        "-map", "1:a",
        "-shortest",
        "-y",
        output
    ])

    return output


# =========================
# UPLOAD TO CLOUDINARY
# =========================
def upload_to_cloudinary(video_path):
    res = cloudinary.uploader.upload(
        video_path,
        resource_type="video"
    )
    return res.get("secure_url")


# =========================
# FULL PIPELINE
# =========================
def generate_slideshow_video(auto):
    """
    Generates a slideshow video, now leveraging the enhanced generate_video.
    Prioritizes image-to-video if a primary image is available.
    """
    base_video_path = None
    # Try to generate a video from the primary image first (image-to-video)
    if auto.primary_image_url:
        base_video_path = generate_video(auto, image_url=auto.primary_image_url)
    
    # If no primary image or image-to-video fails, fallback to standard text-to-video or slideshow
    if not base_video_path:
        base_video_path = generate_video(auto)

    if not base_video_path:
        return None, None

    styled = add_text_overlay(auto, base_video_path)
    final = add_music(styled, auto.id)

    url = upload_to_cloudinary(final)

    # save to model
    auto.video = url
    auto.save()

    return final, url






# =========================
# 🎯 MAIN VIDEO ENGINE
# =========================
def generate_video(auto, image_url: str = ""):
    """
    Smart video generator:
    1. Try configured media providers (text-to-video or image-to-video)
    2. Fallback to ffmpeg slideshow (for text-to-video) or static image (for image-to-video)
    """
    output_path = os.path.join(settings.MEDIA_ROOT, f"ai_video_{auto.id}.mp4")
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    if image_url:
        prompt = image_to_video_prompt(auto) # Use the image-to-video specific prompt
        fallback_func = lambda: download_and_create_static_video(image_url, output_path) # Fallback to static video from image
    else:
        prompt = automotive_reel_prompt(auto, getattr(auto, "image_urls", []) or []) # Existing text-to-video prompt
        fallback_func = lambda: create_slideshow(auto) # Existing slideshow fallback

    try:
        result = generate_media_video(
            prompt,
            aspect_ratio="9:16",
            output_path=output_path,
            image_url=image_url,
            fallback=fallback_func,
        )
        video_path = result.get("path")
        if video_path:
            return video_path
    except MediaClientError as e:
        # Log the error and proceed to fallback
        print(f"Media generation failed: {e}. Falling back.")

    # Manual fallback if all providers fail or raise an exception
    return fallback_func()


# =========================
# 🎯 FULL VIDEO BUILD
# =========================
def build_final_video(auto, image_url: str = ""):
    base = generate_video(auto, image_url=image_url)

    if not base:
        return None

    styled = add_text_overlay(auto, base)
    final = add_music(styled, auto.id)

    url = upload_to_cloudinary(final)

    return url



'''
# 👉 services/video_generator.py

import os
import requests
import subprocess
from django.conf import settings
from .ai_hooks import generate_hook


def download_images(image_urls, auto_id):
    paths = []

    for i, url in enumerate(image_urls):
        path = os.path.join(settings.MEDIA_ROOT, f"{auto_id}_{i}.jpg")

        r = requests.get(url, timeout=10)
        with open(path, "wb") as f:
            f.write(r.content)

        paths.append(path)

    return paths


def create_cinematic_video(auto):
    image_paths = download_images(auto.images, auto.id)

    list_file = os.path.join(settings.MEDIA_ROOT, f"list_{auto.id}.txt")

    with open(list_file, "w") as f:
        for img in image_paths:
            f.write(f"file '{img}'\n")
            f.write("duration 2\n")

    base_video = os.path.join(settings.MEDIA_ROOT, f"base_{auto.id}.mp4")

    subprocess.run([
        "ffmpeg",
        "-f", "concat",
        "-safe", "0",
        "-i", list_file,
        "-vf", "scale=1080:1920",  # vertical (reels/shorts)
        "-pix_fmt", "yuv420p",
        base_video
    ])

    return base_video


def add_text_and_logo(auto, video_path):
    import os
    import subprocess
    from django.conf import settings
    from .ai_hooks import generate_hook

    output = os.path.join(settings.MEDIA_ROOT, f"styled_{auto.id}.mp4")

    hook = generate_hook(auto).replace(":", "\\:").replace("\n", " ")

    logo = os.path.join(settings.MEDIA_ROOT, "logo.jpg")

    filter_str = (
        f"drawtext=text='{hook}':"
        "fontcolor=white:fontsize=48:"
        "x=(w-text_w)/2:y=100:"
        "box=1:boxcolor=black@0.5,"
        "overlay=W-w-20:H-h-20"
    )

    cmd = [
        "ffmpeg",
        "-i", video_path,
        "-i", logo,
        "-filter_complex", filter_str,
        "-y",
        output
    ]

    subprocess.run(cmd, check=True)

    return output



def add_music(video_path, auto_id):
    import os
    import subprocess
    from django.conf import settings

    output = os.path.join(settings.MEDIA_ROOT, f"final_{auto_id}.mp4")
    music = os.path.join(settings.MEDIA_ROOT, "music.mp3")

    cmd = [
        "ffmpeg",
        "-i", video_path,
        "-i", music,
        "-map", "0:v",
        "-map", "1:a",
        "-shortest",
        "-y",
        output
    ]

    subprocess.run(cmd, check=True)

    return output
'''



'''
# 👉 automobile/services/video_generator.py

import os
import requests
import subprocess
from django.conf import settings


def download_images(image_urls, auto_id):
    paths = []

    for i, url in enumerate(image_urls):
        path = os.path.join(settings.MEDIA_ROOT, f"{auto_id}_{i}.jpg")

        r = requests.get(url, timeout=10)
        with open(path, "wb") as f:
            f.write(r.content)

        paths.append(path)

    return paths


def create_slideshow(auto):
    """
    Creates cinematic slideshow video from images
    """

    if not auto.images:
        return None

    image_paths = download_images(auto.images, auto.id)

    # create file list for ffmpeg
    list_file = os.path.join(settings.MEDIA_ROOT, f"list_{auto.id}.txt")

    with open(list_file, "w") as f:
        for img in image_paths:
            f.write(f"file '{img}'\n")
            f.write("duration 2\n")  # 2 sec per image

    output = os.path.join(settings.MEDIA_ROOT, f"video_{auto.id}.mp4")

    cmd = [
        "ffmpeg",
        "-f", "concat",
        "-safe", "0",
        "-i", list_file,
        "-vsync", "vfr",
        "-pix_fmt", "yuv420p",
        "-vf", "scale=1280:720",
        output
    ]

    subprocess.run(cmd)

    return output



def add_voice(video_path, voice_path, auto_id):
    output = os.path.join(settings.MEDIA_ROOT, f"final_{auto_id}.mp4")

    cmd = [
        "ffmpeg",
        "-i", video_path,
        "-i", voice_path,
        "-c:v", "copy",
        "-c:a", "aac",
        "-shortest",
        output
    ]

    subprocess.run(cmd)

    return output
'''



'''
import os
import subprocess
from django.conf import settings


def generate_real_video(auto):
    image = auto.images[0]
    output = os.path.join(settings.MEDIA_ROOT, f"auto_{auto.id}.mp4")

    # download image
    import requests
    img_path = os.path.join(settings.MEDIA_ROOT, f"img_{auto.id}.jpg")

    r = requests.get(image)
    with open(img_path, "wb") as f:
        f.write(r.content)

    # create 5-second video
    cmd = [
        "ffmpeg",
        "-loop", "1",
        "-i", img_path,
        "-c:v", "libx264",
        "-t", "5",
        "-pix_fmt", "yuv420p",
        output
    ]

    subprocess.run(cmd)

    return output
'''







'''
# 👉 automobile/services/video_generator.py

import os
import requests
from django.conf import settings


def generate_simple_video(auto):
    """
    FREE VERSION:
    Uses first image as fake video (fallback)
    """

    if not auto.images:
        return None

    # download first image
    img_url = auto.images[0]
    video_path = os.path.join(settings.MEDIA_ROOT, f"auto_{auto.id}.mp4")

    r = requests.get(img_url)

    with open(video_path, "wb") as f:
        f.write(r.content)

    return video_path
'''




'''
# automobile/services/video_generator.py

import logging

logger = logging.getLogger(__name__)


def create_cinematic(auto):
    """
    TEMPORARY SAFE VERSION
    Skips video generation if moviepy is not available.
    """

    logger.warning(f"[VIDEO] Skipped video generation for Automobile ID={auto.id}")

    # Optional: set placeholder
    auto.slideshow_video_url = ""
    auto.reel_video_url = ""

    return "video_skipped"
'''







'''
# 👉 services/video_generator.py
import os
import uuid
import requests
from django.conf import settings
from .voice import generate_voice


def _lazy_import_moviepy():
    try:
        from moviepy.editor import ImageClip, concatenate_videoclips, AudioFileClip
        return ImageClip, concatenate_videoclips, AudioFileClip
    except ImportError:
        raise ImportError(
            "moviepy not installed. Run:\n"
            "pip install moviepy"
        )


def download_image(url):
    filename = os.path.join(settings.MEDIA_ROOT, f"{uuid.uuid4()}.jpg")

    r = requests.get(url, timeout=10)
    with open(filename, "wb") as f:
        f.write(r.content)

    return filename


def create_cinematic(auto):
    ImageClip, concatenate_videoclips, AudioFileClip = _lazy_import_moviepy()

    voice = generate_voice(auto.fb_post or auto.title, f"voice_{auto.id}.mp3")

    clips = []

    for url in auto.images:
        img = download_image(url)

        clip = ImageClip(img).set_duration(3).fadein(1).fadeout(1)
        clips.append(clip)

    video = concatenate_videoclips(clips)

    audio = AudioFileClip(voice)
    final = video.set_audio(audio)

    output = os.path.join(settings.MEDIA_ROOT, f"cinematic_{auto.id}.mp4")
    final.write_videofile(output, fps=24)

    return output
'''


