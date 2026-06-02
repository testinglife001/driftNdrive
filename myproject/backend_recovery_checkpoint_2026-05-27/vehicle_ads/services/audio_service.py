# vehicle_ads/services/audio_service.py

from openai import OpenAI

client = OpenAI()


def transcribe_audio(path):
    with open(path, "rb") as f:
        res = client.audio.transcriptions.create(
            model="gpt-4o-transcribe",
            file=f
        )
    return res.text