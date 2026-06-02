# marketing/services/ads_service.py
"""
Meta Marketing API — AdsService.
Only called when AdAccount is configured.
"""
import json, logging
from .ai_service import AIService
logger = logging.getLogger(__name__)

class AdsService:
    @staticmethod
    def generate_ad_copy(product, objective:str="OUTCOME_ENGAGEMENT")->dict:
        return AIService.generate_ad_copy(product, objective)

    @staticmethod
    def create_campaign(ad_campaign_obj):
        from facebook_business.api import FacebookAdsApi
        from facebook_business.adobjects.adaccount  import AdAccount
        from facebook_business.adobjects.campaign   import Campaign
        from facebook_business.adobjects.adset      import AdSet
        from facebook_business.adobjects.adcreative import AdCreative
        from facebook_business.adobjects.ad         import Ad
        product = ad_campaign_obj.product
        acc     = ad_campaign_obj.ad_account
        FacebookAdsApi.init(app_id=acc.app_id, app_secret=acc.app_secret, access_token=acc.access_token)
        account = AdAccount(acc.ad_account_id)
        if not ad_campaign_obj.ad_headline:
            copy = AdsService.generate_ad_copy(product, ad_campaign_obj.objective)
            ad_campaign_obj.ad_headline    = copy.get("headline","")[:40]
            ad_campaign_obj.ad_body        = copy.get("body","")[:125]
            ad_campaign_obj.ad_description = copy.get("description","")[:30]
            ad_campaign_obj.cta_button     = copy.get("cta_button","CONTACT_US")
            ad_campaign_obj.save(update_fields=["ad_headline","ad_body","ad_description","cta_button"])
        name = ad_campaign_obj.name or f"CarEarth-{product.slug}-{ad_campaign_obj.objective}"
        camp = account.create_campaign(params={
            Campaign.Field.name:name, Campaign.Field.objective:ad_campaign_obj.objective,
            Campaign.Field.status:Campaign.Status.paused, Campaign.Field.special_ad_categories:[],
        })
        ad_campaign_obj.fb_campaign_id = camp["id"]
        ad_campaign_obj.save(update_fields=["fb_campaign_id"])
        targeting = {"geo_locations":{"countries":["BD"],"cities":[{"key":"1820318"}]},
                     "age_min":ad_campaign_obj.target_age_min,"age_max":ad_campaign_obj.target_age_max,
                     "publisher_platforms":["facebook"],"facebook_positions":["feed","story","reels"]}
        adset = account.create_ad_set(params={
            AdSet.Field.name:f"{name}-adset", AdSet.Field.campaign_id:camp["id"],
            AdSet.Field.daily_budget:int(float(ad_campaign_obj.daily_budget)*100),
            AdSet.Field.billing_event:AdSet.BillingEvent.impressions,
            AdSet.Field.optimization_goal:AdSet.OptimizationGoal.reach,
            AdSet.Field.targeting:targeting, AdSet.Field.status:AdSet.Status.paused,
        })
        ad_campaign_obj.fb_adset_id = adset["id"]
        ad_campaign_obj.save(update_fields=["fb_adset_id"])
        from ..models import FacebookPage
        img_url = (product.images.first().effective_url if product.images.exists() else product.image_url or "")
        page    = FacebookPage.objects.filter(active=True).first()
        wa_link = f"https://wa.me/8801617063739?text=Interested+in+{product.brand}+{product.name}"
        link_data = {"message":ad_campaign_obj.ad_body,"name":ad_campaign_obj.ad_headline,
                     "description":ad_campaign_obj.ad_description,
                     "call_to_action":{"type":ad_campaign_obj.cta_button,"value":{"link":wa_link}}}
        if img_url: link_data["picture"] = img_url
        creative = account.create_ad_creative(params={
            AdCreative.Field.name:f"{name}-creative",
            AdCreative.Field.object_story_spec:{"page_id":page.page_id if page else "","link_data":link_data},
        })
        ad_campaign_obj.fb_creative_id = creative["id"]
        ad_campaign_obj.save(update_fields=["fb_creative_id"])
        ad = account.create_ad(params={
            Ad.Field.name:f"{name}-ad", Ad.Field.adset_id:adset["id"],
            Ad.Field.creative:{"creative_id":creative["id"]}, Ad.Field.status:Ad.Status.paused,
        })
        ad_campaign_obj.fb_ad_id = ad["id"]
        ad_campaign_obj.status   = "active"
        ad_campaign_obj.save(update_fields=["fb_ad_id","status"])
        return {"success":True,"campaign_id":camp["id"],"ad_id":ad["id"]}
