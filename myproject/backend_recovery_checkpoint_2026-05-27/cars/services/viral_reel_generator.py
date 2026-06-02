# cars/services/viral_reel_generator.py

import os
import subprocess
from typing import List

def generate_viral_car_reel(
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
        os.rename(img, frame_path)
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