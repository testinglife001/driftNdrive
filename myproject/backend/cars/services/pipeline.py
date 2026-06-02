# cars/services/pipeline.py
from celery import chain

from ..tasks import (
    generate_marketing_content_task,
    publish_to_facebook_task,
    sync_catalog_task,
    publish_marketplace_task,
)
from ..tasks import create_ad_campaign_task


def run_full_marketing_pipeline(car_id: int):

    workflow = chain(
        generate_marketing_content_task.s(car_id),
        publish_to_facebook_task.s(),
        sync_catalog_task.s(),
        publish_marketplace_task.s(),
        create_ad_campaign_task.s(),
        # generate_reel_video_task.s(),
        # upload_reel_task.s(),
    )

    return workflow.delay()