# vehicle_ads/services/speech_service.py
# vehicle_ads/services/speech_service.py

from openai import OpenAI

def transcribe_audio(path):
    client = OpenAI()  # ✅ lazy init

    with open(path, "rb") as f:
        transcript = client.audio.transcriptions.create(
            model="gpt-4o-mini-transcribe",
            file=f
        )

    return transcript.text







'''
from openai import OpenAI

client = OpenAI()

def transcribe_audio(path: str) -> str:
    with open(path, "rb") as f:
        res = client.audio.transcriptions.create(
            model="gpt-4o-transcribe",
            file=f
        )
    return res.text
'''
