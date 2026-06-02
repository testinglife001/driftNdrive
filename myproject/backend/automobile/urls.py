# 👉 automobile/urls.py
from django.urls import path
from .views import (
    ai_generations_report,
    automobile_list,
    automobile_contents,
    generate_content,
    generate_video,
    group_copy_package,
    group_package,
    groups_by_account,
    generate_slideshow,
    full_automation,
    run_automation,
    create_automobile,
    automobile_detail,
    publish_content,
    publish_story,
    publish_reel,
    latest_content,
    latest_content_ordered,
    regenerate_content,
    automate_group_posting,
    # 🛒 Marketplace
    marketplace_blast_data,
    cached_marketplace_blast_data,
    marketplace_listing_callback,
    enqueue_marketplace_listing,
    start_marketplace_listing,
    marketplace_queue_status,
    proxy_image
)
from .views_posting import content_for_posting

urlpatterns = [
    path("", automobile_list),
    path("ai-generations/", ai_generations_report),
    path("create/", create_automobile),
    path("<int:pk>/", automobile_detail),

    path("<int:pk>/posting-content/", content_for_posting),

    path("<int:pk>/contents/", automobile_contents),
    path("<int:pk>/content/latest/", latest_content),
    path("<int:pk>/content/latest-ordered/", latest_content_ordered),

    path("<int:pk>/generate/", generate_content),
    path("<int:pk>/regenerate/", regenerate_content),
    path("<int:pk>/generate-video/", generate_video),
    path("<int:pk>/group-package-copy/", group_copy_package),
    path("<int:pk>/group-package/", group_package),
    path("api/groups/<str:acc>/", groups_by_account),
    path("<int:pk>/generate-slideshow/", generate_slideshow),
    path("<int:pk>/automate-group-posting/", automate_group_posting),

    path("content/<int:pk>/publish/", publish_content),
    path("content/<int:pk>/publish-story/", publish_story),
    path("content/<int:pk>/publish-reel/", publish_reel),

    path("<int:pk>/full-auto/", full_automation),
    path("<int:pk>/automation/", run_automation),

    # 🛒 MARKETPLACE LISTING ROUTES
    path("<int:pk>/blast-data/", marketplace_blast_data),
    path("<int:pk>/marketplace-blast/", marketplace_blast_data),
    path("<int:pk>/marketplace-cached-blast/", cached_marketplace_blast_data),
    path("<int:pk>/marketplace-enqueue/", enqueue_marketplace_listing),
    path("<int:pk>/marketplace-start/", start_marketplace_listing),
    path("marketplace/callback/", marketplace_listing_callback),
    path("marketplace/queue-status/", marketplace_queue_status),

    # in urlpatterns:
    path("proxy-image/", proxy_image),
    
]
