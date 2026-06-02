# marketing/services/groups_service.py
"""
Facebook Groups — Manual Posting Queue.
Groups API deprecated April 2024 — generates copy for manual paste.

FIX: Replaced legacy Claude calls with AIService._openai() (OpenAI-only build).
"""

import datetime
import logging
from django.utils import timezone

logger = logging.getLogger(__name__)


class GroupsService:

    @staticmethod
    def generate_group_post(product, group_obj) -> str:
        from .ai_service import AIService

        group_hint  = f"{group_obj.name} {group_obj.notes}".lower()
        is_buy_sell = any(w in group_hint for w in ["buy","sell","sale","বিক্রি","কিনুন","marketplace"])
        is_vip      = any(w in group_hint for w in ["vip","luxury","premium","executive"])

        if is_buy_sell:
            tone_note = "Write as a direct buy/sell listing. Lead with price. Short and scannable."
        elif is_vip:
            tone_note = "Write in elevated luxury tone targeting executives."
        else:
            tone_note = "Write as a car enthusiast community post. Friendly, specs-focused."

        prompt = (
            f"Generate a Facebook group post for this car.\n\n"
            f"Target group: {group_obj.name}\n{tone_note}\n\n"
            f"Car: {product.model_year} {product.brand} {product.name} {product.grade}\n"
            f"Price: ৳{product.price} BDT\n"
            f"Engine: {product.engine}\nMileage: {product.mileage} KM\n"
            f"Auction Grade: {product.auction_grade}\nColor: {product.color}\n"
            f"Features: {product.features}\n\n"
            f"Rules:\n- Max 200 words\n- Bangla + English mixed\n- Emoji-rich\n"
            f"- Include price prominently\n- End with: 01617-063739 | 01919-930460\n"
            f"- 6-8 hashtags at the end\n- Do NOT mention 'Car Earth Facebook Page'\n\n"
            f"Return ONLY the post text."
        )

        try:
            client = AIService._openai()
            resp = client.chat.completions.create(
                model="gpt-4o-mini",
                max_tokens=600,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You write Facebook group posts for Car Earth, a Japanese car importer "
                            "in Baridhara, Dhaka. Phone: 01617-063739 | 01919-930460. "
                            "Address: Plot-02, Road-18, Block-J, Baridhara, Dhaka."
                        ),
                    },
                    {"role": "user", "content": prompt},
                ],
            )
            return resp.choices[0].message.content.strip()
        except Exception as e:
            logger.warning("[GroupsService] OpenAI failed: %s", e)
            return (
                f"🚗 {product.model_year} {product.brand} {product.name}\n"
                f"💰 ৳{product.price} BDT\n"
                f"📞 01617-063739 | 01919-930460\n"
                f"#CarEarth #JapanImport #DhakaCar"
            )

    @staticmethod
    def queue_product_for_groups(product, groups=None, generated_post=None) -> list:
        from ..models import FacebookGroup, GroupPostQueue

        if groups is None:
            groups = FacebookGroup.objects.filter(active=True)

        queued    = []
        base_time = timezone.now()

        for i, group in enumerate(groups):
            post_text = GroupsService.generate_group_post(product, group)
            scheduled = base_time + datetime.timedelta(minutes=30 * i)
            queue_item = GroupPostQueue.objects.create(
                product=product, group=group, generated_post=generated_post,
                post_text=post_text, scheduled_for=scheduled, status="pending",
            )
            queued.append(queue_item)

        return queued

    @staticmethod
    def get_daily_brief() -> list:
        from ..models import GroupPostQueue
        today = timezone.now().date()
        return (
            GroupPostQueue.objects
            .filter(status="pending", scheduled_for__date=today)
            .select_related("product", "group")
            .order_by("scheduled_for")
        )

    @staticmethod
    def mark_posted(queue_item_id: int):
        from ..models import GroupPostQueue
        item = GroupPostQueue.objects.get(id=queue_item_id)
        item.status    = "posted"
        item.posted_at = timezone.now()
        item.save(update_fields=["status", "posted_at"])
        return item