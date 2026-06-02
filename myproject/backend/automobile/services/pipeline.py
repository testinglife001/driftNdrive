# automobile/services/pipeline.py

import logging
from django.db import transaction

from automobile.models import AutoStatus, AutomobileContent

from .video_generator import build_final_video
from .thumbnail import generate_thumbnail
from .voice import generate_voice
from .ai_content import generate_content

logger = logging.getLogger(__name__)


# ===============================
# 🚀 MAIN PIPELINE
# ===============================
@transaction.atomic
def run_pipeline(auto):
    try:
        logger.info(f"🚀 Pipeline started for Auto ID: {auto.id}")

        auto.status = AutoStatus.PROCESSING
        auto.save(update_fields=["status"])

        # =========================
        # 🎬 STEP 1: VIDEO
        # =========================
        video_url = build_final_video(auto)

        if not video_url:
            raise Exception("Video generation failed")

        auto.video = video_url
        auto.save(update_fields=["video"])

        # =========================
        # 🖼️ STEP 2: THUMBNAIL
        # =========================
        thumbnail = generate_thumbnail(auto)

        # =========================
        # 🔊 STEP 3: VOICE (OPTIONAL)
        # =========================
        voice = generate_voice(auto)  # optional use later

        # =========================
        # ✍️ STEP 4: AI CONTENT
        # =========================
        '''
        content_data = generate_content(auto)

        content = AutomobileContent.objects.create(
            automobile=auto,

            fb_post=content_data.get("fb_post", ""),
            reel_caption=content_data.get("reel_caption", ""),

            youtube_title=content_data.get("youtube_title", ""),
            youtube_description=content_data.get("youtube_description", ""),

            hashtags=content_data.get("hashtags", []),
        )
        '''
        content = generate_content(auto)

        # =========================
        # ✅ FINALIZE
        # =========================
        auto.status = AutoStatus.GENERATED
        auto.save(update_fields=["status"])

        logger.info(f"✅ Pipeline completed for Auto ID: {auto.id}")

        return {
            "video": video_url,
            "thumbnail": thumbnail,
            "content_id": content.id
        }

    except Exception as e:
        logger.error(f"❌ Pipeline failed: {str(e)}")

        auto.status = AutoStatus.FAILED
        auto.save(update_fields=["status"])

        raise








'''
# automobile/services/pipeline.py

import logging
# from .video_generator import generate_real_video
# from .video_generator import create_slideshow, add_voice
# from .voice import generate_voice
from .video_generator import (
    # create_cinematic_video,
    generate_slideshow_video,
    # add_text_and_logo,
    add_text_overlay,
    add_music
)
from .voice import generate_voice
# from .video_generator import create_cinematic_video
from .thumbnail import generate_thumbnail

logger = logging.getLogger(__name__)
# automobile/services/pipeline.py

import logging
from django.db import transaction

from automobile.models import AutoStatus, AutomobileContent

from .video_generator import build_final_video
from .thumbnail import generate_thumbnail
from .voice import generate_voice
from .content_generator import generate_ai_content

logger = logging.getLogger(__name__)


# ===============================
# 🚀 MAIN PIPELINE
# ===============================
@transaction.atomic
def run_pipeline(auto):
    try:
        logger.info(f"🚀 Pipeline started for Auto ID: {auto.id}")

        auto.status = AutoStatus.PROCESSING
        auto.save(update_fields=["status"])

        # =========================
        # 🎬 STEP 1: VIDEO
        # =========================
        video_url = build_final_video(auto)

        if not video_url:
            raise Exception("Video generation failed")

        auto.video = video_url
        auto.save(update_fields=["video"])

        # =========================
        # 🖼️ STEP 2: THUMBNAIL
        # =========================
        thumbnail = generate_thumbnail(auto)

        # =========================
        # 🔊 STEP 3: VOICE (OPTIONAL)
        # =========================
        voice = generate_voice(auto)  # optional use later

        # =========================
        # ✍️ STEP 4: AI CONTENT
        # =========================
        content_data = generate_ai_content(auto)

        content = AutomobileContent.objects.create(
            automobile=auto,

            fb_post=content_data.get("fb_post", ""),
            reel_caption=content_data.get("reel_caption", ""),

            youtube_title=content_data.get("youtube_title", ""),
            youtube_description=content_data.get("youtube_description", ""),

            hashtags=content_data.get("hashtags", []),
        )

        # =========================
        # ✅ FINALIZE
        # =========================
        auto.status = AutoStatus.GENERATED
        auto.save(update_fields=["status"])

        logger.info(f"✅ Pipeline completed for Auto ID: {auto.id}")

        return {
            "video": video_url,
            "thumbnail": thumbnail,
            "content_id": content.id
        }

    except Exception as e:
        logger.error(f"❌ Pipeline failed: {str(e)}")

        auto.status = AutoStatus.FAILED
        auto.save(update_fields=["status"])

        raise




# pipeline.py
def run_pipeline(auto):
    # video = create_cinematic_video(auto)
    video = generate_slideshow_video(auto)
    thumb = generate_thumbnail(auto)

    auto.slideshow_video_url = video
    auto.status = "generated"
    auto.save()

    return {
        "video": video,
        "thumbnail": thumb
    }
'''







'''
# 👉 services/pipeline.py
from .video_generator import create_cinematic


def run_pipeline(auto):
    video = create_cinematic(auto)

    auto.video = video
    auto.status = "generated"
    auto.save()

    return video
'''
