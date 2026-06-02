# cars/services/video_generator.py
import subprocess
import os


def create_car_reel(images, output):

    for i, img in enumerate(images):
        os.rename(img, f"frame_{i:03d}.jpg")

    cmd = [
        "ffmpeg",
        "-y",
        "-framerate", "1/2",
        "-i", "frame_%03d.jpg",
        "-vf",
        "scale=1080:1920,zoompan=z='min(zoom+0.0015,1.5)':d=125",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        output
    ]

    subprocess.run(cmd)