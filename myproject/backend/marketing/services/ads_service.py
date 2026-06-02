# marketing/services/ads_service.py
"""
Meta Marketing API service for Car Earth.
Creates: Campaign → AdSet → AdCreative → Ad.

Uses the shared rotating AI router for ad copy generation.
NOTE: This service is only called when you have a Meta Ad Account configured.
      The tasks that call it are commented out in tasks.py until then.

Requires: pip install facebook-business
"""

import json
import logging
import os

from django.conf import settings

logger = logging.getLogger(__name__)


def _init_sdk(ad_account_obj):
    """Initialize the Facebook Ads SDK with credentials from AdAccount model."""
    from facebook_business.api import FacebookAdsApi
    FacebookAdsApi.init(
        app_id       = ad_account_obj.app_id,
        app_secret   = ad_account_obj.app_secret,
        access_token = ad_account_obj.access_token,
    )
    return ad_account_obj.ad_account_id  # e.g. "act_XXXXXXXXXX"


class AdsService:

    @staticmethod
    def generate_ad_copy(product, objective: str) -> dict:
        """
        Generate Facebook Ad copy using the configured rotating AI providers.
        Returns: { headline, body, description, cta_button }
        """
        from .ai_service import AIService

        obj_map = {
            "OUTCOME_TRAFFIC":    "drive WhatsApp messages and phone calls",
            "OUTCOME_ENGAGEMENT": "get maximum likes, comments and shares",
            "OUTCOME_LEADS":      "generate contact form leads",
            "OUTCOME_AWARENESS":  "build brand awareness for Car Earth",
            "OUTCOME_SALES":      "drive direct purchase inquiries",
        }
        goal = obj_map.get(objective, "drive engagement and inquiries")

        prompt = (
            f"Write Facebook Ad copy to {goal}.\n\n"
            f"Car: {product.model_year} {product.brand} {product.name} {product.grade}\n"
            f"Price: ৳{product.price} BDT\n"
            f"Key features: {product.features or 'Premium imported Japanese vehicle'}\n"
            f"Auction Grade: {product.auction_grade or 'Verified'}\n\n"
            f"Return ONLY a JSON object with these exact keys (no markdown, no explanation):\n"
            f'{{"headline":"max 40 chars","body":"max 125 chars, include price",'
            f'"description":"max 30 chars","cta_button":"CONTACT_US"}}\n'
            f"cta_button must be one of: CONTACT_US, LEARN_MORE, WHATSAPP_MESSAGE, GET_QUOTE"
        )

        try:
            client = AIService._ai_client()
            resp = client.chat.completions.create(
                model="rotating-ai",
                max_tokens=300,
                messages=[{
                    "role": "system",
                    "content": "You write concise, high-converting Facebook Ad copy for Car Earth, a Japanese car importer in Baridhara, Dhaka.",
                }, {
                    "role": "user",
                    "content": prompt,
                }],
            )
            raw = resp.choices[0].message.content.strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            return json.loads(raw.strip())
        except Exception as e:
            logger.warning("[AdsService] Ad copy generation failed: %s", e)
            return {
                "headline":    f"{product.model_year} {product.brand} {product.name}"[:40],
                "body":        f"🚗 Premium Japanese Import | ৳{product.price} | Car Earth Baridhara"[:125],
                "description": "Contact us today!"[:30],
                "cta_button":  "CONTACT_US",
            }

    @staticmethod
    def create_campaign(ad_campaign_obj):
        """
        Creates a full FB ad campaign for an AdCampaign model instance.
        Campaign starts PAUSED — review in Ads Manager before activating.
        """
        from facebook_business.adobjects.adaccount  import AdAccount
        from facebook_business.adobjects.campaign   import Campaign
        from facebook_business.adobjects.adset      import AdSet
        from facebook_business.adobjects.adcreative import AdCreative
        from facebook_business.adobjects.ad         import Ad

        product = ad_campaign_obj.product

        try:
            account_id = _init_sdk(ad_campaign_obj.ad_account)
            account    = AdAccount(account_id)

            # Step 1: Ad copy
            if not ad_campaign_obj.ad_headline:
                copy = AdsService.generate_ad_copy(product, ad_campaign_obj.objective)
                ad_campaign_obj.ad_headline    = copy.get("headline", "")[:40]
                ad_campaign_obj.ad_body        = copy.get("body", "")[:125]
                ad_campaign_obj.ad_description = copy.get("description", "")[:30]
                ad_campaign_obj.cta_button     = copy.get("cta_button", "CONTACT_US")
                ad_campaign_obj.save(update_fields=["ad_headline","ad_body","ad_description","cta_button"])

            # Step 2: Campaign
            campaign_name = (
                ad_campaign_obj.name or
                f"CarEarth – {product.brand} {product.name} – {ad_campaign_obj.objective}"
            )
            campaign = account.create_campaign(params={
                Campaign.Field.name:                  campaign_name,
                Campaign.Field.objective:             ad_campaign_obj.objective,
                Campaign.Field.status:                Campaign.Status.paused,
                Campaign.Field.special_ad_categories: [],
            })
            ad_campaign_obj.fb_campaign_id = campaign["id"]
            ad_campaign_obj.save(update_fields=["fb_campaign_id"])

            # Step 3: AdSet
            targeting = {
                "geo_locations": {
                    "countries": ["BD"],
                    "cities": [{"key": "1820318"}],  # Dhaka
                },
                "age_min":              ad_campaign_obj.target_age_min,
                "age_max":              ad_campaign_obj.target_age_max,
                "publisher_platforms":  ["facebook"],
                "facebook_positions":   ["feed", "story", "reels"],
            }
            if ad_campaign_obj.target_interests:
                interests = [i.strip() for i in ad_campaign_obj.target_interests.split(",") if i.strip()]
                if interests:
                    targeting["flexible_spec"] = [
                        {"interests": [{"name": i} for i in interests[:10]]}
                    ]

            adset_params = {
                AdSet.Field.name:              f"{campaign_name} – AdSet",
                AdSet.Field.campaign_id:       ad_campaign_obj.fb_campaign_id,
                AdSet.Field.daily_budget:      int(float(ad_campaign_obj.daily_budget) * 100),
                AdSet.Field.billing_event:     AdSet.BillingEvent.impressions,
                AdSet.Field.optimization_goal: AdSet.OptimizationGoal.reach,
                AdSet.Field.targeting:         targeting,
                AdSet.Field.status:            AdSet.Status.paused,
            }
            if ad_campaign_obj.start_time:
                adset_params[AdSet.Field.start_time] = ad_campaign_obj.start_time.isoformat()
            if ad_campaign_obj.end_time:
                adset_params[AdSet.Field.end_time] = ad_campaign_obj.end_time.isoformat()

            adset = account.create_ad_set(params=adset_params)
            ad_campaign_obj.fb_adset_id = adset["id"]
            ad_campaign_obj.save(update_fields=["fb_adset_id"])

            # Step 4: AdCreative
            # Use effective_url so Cloudinary-uploaded images are included
            img = product.images.first()
            image_url = img.effective_url if img else (product.image_url or "")

            from ..models import FacebookPage
            fb_page = FacebookPage.objects.filter(active=True).first()
            page_id = fb_page.page_id if fb_page else ""

            wa_link = (
                f"https://wa.me/8801617063739?text=I%20am%20interested%20in%20the%20"
                f"{product.brand}%20{product.name}"
            )
            link_data = {
                "message":     ad_campaign_obj.ad_body,
                "name":        ad_campaign_obj.ad_headline,
                "description": ad_campaign_obj.ad_description,
                "call_to_action": {
                    "type":  ad_campaign_obj.cta_button,
                    "value": {"link": wa_link},
                },
            }
            if image_url:
                link_data["picture"] = image_url

            creative = account.create_ad_creative(params={
                AdCreative.Field.name: f"{campaign_name} – Creative",
                AdCreative.Field.object_story_spec: {
                    "page_id":   page_id,
                    "link_data": link_data,
                },
            })
            ad_campaign_obj.fb_creative_id = creative["id"]
            ad_campaign_obj.save(update_fields=["fb_creative_id"])

            # Step 5: Ad
            ad = account.create_ad(params={
                Ad.Field.name:      f"{campaign_name} – Ad",
                Ad.Field.adset_id:  ad_campaign_obj.fb_adset_id,
                Ad.Field.creative:  {"creative_id": ad_campaign_obj.fb_creative_id},
                Ad.Field.status:    Ad.Status.paused,
            })
            ad_campaign_obj.fb_ad_id = ad["id"]
            ad_campaign_obj.status   = "active"
            ad_campaign_obj.save(update_fields=["fb_ad_id", "status"])

            return {
                "success":     True,
                "campaign_id": ad_campaign_obj.fb_campaign_id,
                "ad_id":       ad_campaign_obj.fb_ad_id,
            }

        except Exception as e:
            ad_campaign_obj.status        = "failed"
            ad_campaign_obj.error_message = str(e)
            ad_campaign_obj.save(update_fields=["status", "error_message"])
            raise

    @staticmethod
    def set_campaign_status(ad_campaign_obj, new_status: str):
        from facebook_business.adobjects.campaign import Campaign
        _init_sdk(ad_campaign_obj.ad_account)
        if not ad_campaign_obj.fb_campaign_id:
            raise ValueError("No fb_campaign_id on this AdCampaign.")
        Campaign(ad_campaign_obj.fb_campaign_id).api_update(
            params={Campaign.Field.status: new_status}
        )

    @staticmethod
    def get_insights(ad_campaign_obj) -> dict:
        from facebook_business.adobjects.campaign import Campaign
        _init_sdk(ad_campaign_obj.ad_account)
        if not ad_campaign_obj.fb_campaign_id:
            return {}
        insights = Campaign(ad_campaign_obj.fb_campaign_id).get_insights(
            fields=["spend", "impressions", "clicks", "reach", "cpm", "cpc"]
        )
        return list(insights)[0] if insights else {}
