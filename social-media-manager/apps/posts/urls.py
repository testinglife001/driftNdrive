posts/urls.py

from rest_framework.routers import DefaultRouter
from .views import PostViewSet, PostVariantViewSet, ScheduledPostViewSet

router = DefaultRouter()

router.register(r"posts", PostViewSet)
router.register(r"post-variants", PostVariantViewSet)
router.register(r"scheduled-posts", ScheduledPostViewSet)

urlpatterns = router.urls