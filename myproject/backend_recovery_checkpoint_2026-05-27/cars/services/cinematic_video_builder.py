# cars/services/c
import subprocess


def build_cinematic_reel(images, hooks, music, output):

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

    subprocess.run(cmd)



