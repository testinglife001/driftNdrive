# automobile/services/voice.py
from gtts import gTTS
import os
from django.conf import settings


def generate_voice(auto):
    text = auto.fb_post or auto.description or auto.title
    path = os.path.join(settings.MEDIA_ROOT, f"voice_{auto.id}.mp3")

    tts = gTTS(text=text[:500], lang="en")
    tts.save(path)

    return path








'''
# 👉 services/voice.py
# 👉 voice.py

from gtts import gTTS
import os
from django.conf import settings


def generate_voice(text, auto_id):
    path = os.path.join(settings.MEDIA_ROOT, f"voice_{auto_id}.mp3")

    tts = gTTS(text=text[:500], lang="en")  # limit length
    tts.save(path)

    return path
'''
