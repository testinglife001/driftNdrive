# marketing/services/groups_service.py
import datetime, logging
from django.utils import timezone
from .ai_service import AIService
logger = logging.getLogger(__name__)

class GroupsService:
    @staticmethod
    def generate_group_post(product, group_obj)->str:
        return AIService.generate_group_post(product, group_obj)

    @staticmethod
    def queue_product_for_groups(product, groups=None, generated_post=None)->list:
        from ..models import FacebookGroup, GroupPostQueue
        if groups is None:
            groups = FacebookGroup.objects.filter(active=True)
        queued=[]; base=timezone.now()
        for i,group in enumerate(groups):
            text = GroupsService.generate_group_post(product, group)
            q = GroupPostQueue.objects.create(
                product=product, group=group, generated_post=generated_post,
                post_text=text, scheduled_for=base+datetime.timedelta(minutes=30*i),
                status="pending",
            )
            queued.append(q)
        return queued

    @staticmethod
    def get_daily_brief()->list:
        from ..models import GroupPostQueue
        return (GroupPostQueue.objects
                .filter(status="pending", scheduled_for__date=timezone.now().date())
                .select_related("product","group").order_by("scheduled_for"))

    @staticmethod
    def mark_posted(item_id:int):
        from ..models import GroupPostQueue
        item = GroupPostQueue.objects.get(id=item_id)
        item.status="posted"; item.posted_at=timezone.now()
        item.save(update_fields=["status","posted_at"]); return item
