from django.urls import path, include
from .views import (
    CarListView,
    CarDetailView,
    generate_content_view,
    publish_car_view,
    sync_catalog_view,
    automotive_feed,
    ModificationCategoryViewSet,
    ModificationViewSet,
    ModificationAssetTemplateViewSet,
    visual_anchor_presets,
    CarModificationViewSet,
    VisualModProjectViewSet,
    VisualModProjectSnapshotViewSet,
    VisualModProjectExportViewSet,
    CustomPresetViewSet,
    # CarModificationViewSet,
    VisualModLayerViewSet, # Import the new ViewSet
    CarPartViewSet
)
from .views_groups import (
    next_draft_api,
    report_draft_api,
    manual_copy_api,
    rate_limit_detected_api,
    record_engagement_api,
    group_list_api,
    group_detail_api,
    build_queue_api,
    build_optimal_queue_api,
    group_analytics_api,
    overall_analytics_api,
    best_times_api,
    top_groups_api,
    ab_test_results_api,
    account_list_api,
    release_accounts_api,
    run_health_check_api,
    compliance_logs_api,
    draft_list_api,
    # CarModificationViewSet,
    # VisualModLayerViewSet, # Import the new ViewSet
)
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register(r"modification-categories", ModificationCategoryViewSet, basename="modification-category")
router.register(r"modifications", ModificationViewSet, basename="modification")
router.register(r"asset-templates", ModificationAssetTemplateViewSet, basename="modification-asset-template")
router.register(r"car-modifications", CarModificationViewSet, basename="car-modification")
router.register(r"visual-projects", VisualModProjectViewSet, basename="visual-mod-project")
router.register(r"visual-mods", VisualModLayerViewSet, basename="visual-mod-layer") # Register VisualModLayerViewSet
router.register(r"visual-project-snapshots", VisualModProjectSnapshotViewSet, basename="visual-mod-project-snapshot")
router.register(r"visual-project-exports", VisualModProjectExportViewSet, basename="visual-mod-project-export")
router.register(r"custom-presets", CustomPresetViewSet, basename="custom-preset")
router.register(r"car-parts", CarPartViewSet)

# router.register(r"visual-mods", VisualModLayerViewSet, basename="visual-mod-layer") # Register VisualModLayerViewSet

urlpatterns = [
path("mods/anchor-presets/", visual_anchor_presets, name="visual-anchor-presets"),
# Router endpoints
path("mods/", include(router.urls)),

    # Core car endpoints
    path("", CarListView.as_view(), name="car-list"),
    path("<int:pk>/", CarDetailView.as_view(), name="car-detail"),
    path("<int:pk>/generate-content/", generate_content_view, name="car-generate-content"),
    path("<int:pk>/publish/", publish_car_view, name="car-publish"),
    path("<int:pk>/sync-catalog/", sync_catalog_view, name="car-sync-catalog"),
    path("feed/automotive.xml", automotive_feed, name="automotive-feed"),

    # Group Automation - Draft Assistant (Extension)
    path("drafts/next/", next_draft_api, name="next-draft"),
    path("drafts/<int:draft_id>/report/", report_draft_api, name="report-draft"),
    path("drafts/<int:draft_id>/manual-copy/", manual_copy_api, name="manual-copy"),
    path("groups/rate-limit-detected/", rate_limit_detected_api, name="rate-limit-detected"),
    path("groups/<int:group_id>/engage/", record_engagement_api, name="record-engagement"),

    # Group Management
    path("groups/", group_list_api, name="group-list"),
    path("groups/<int:group_id>/", group_detail_api, name="group-detail"),

    # Queue Building
    path("cars/<int:car_id>/build-queue/", build_queue_api, name="build-queue"),
    path("cars/<int:car_id>/build-optimal-queue/", build_optimal_queue_api, name="build-optimal-queue"),

    # Analytics
    path("analytics/groups/<int:group_id>/", group_analytics_api, name="group-analytics"),
    path("analytics/overall/", overall_analytics_api, name="overall-analytics"),
    path("analytics/best-times/", best_times_api, name="best-times"),
    path("analytics/top-groups/", top_groups_api, name="top-groups"),
    path("analytics/ab-test/", ab_test_results_api, name="ab-test-results"),

    # Account Management
    path("accounts/", account_list_api, name="account-list"),
    path("accounts/release/", release_accounts_api, name="release-accounts"),

    # Health & Compliance
    path("health/check/", run_health_check_api, name="run-health-check"),
    path("compliance/logs/", compliance_logs_api, name="compliance-logs"),

    # Draft Management
    path("drafts/", draft_list_api, name="draft-list"),

    # Marketplace Automation
    path("marketplace/", include("cars.urls_marketplace")),
]
