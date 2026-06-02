# marketing/services/catalog_service.py
import re, logging, requests
from django.utils import timezone
logger = logging.getLogger(__name__)
GRAPH_BASE = "https://graph.facebook.com/v25.0"

class CatalogService:

    @staticmethod
    def sync_listing(listing_obj):
        p = listing_obj.product
        cat = listing_obj.catalog

        if not listing_obj.title:
            listing_obj.title = f"{p.model_year} {p.brand} {p.name} {p.grade}".strip()

        if not listing_obj.description:
            listing_obj.description = CatalogService._desc(p)

        if not listing_obj.image_url:
            img = p.images.first()
            listing_obj.image_url = img.effective_url if img else (p.image_url or "")

        if not listing_obj.image_alt_text:
            listing_obj.image_alt_text = listing_obj.title

        if not listing_obj.price_bdt:
            listing_obj.price_bdt = CatalogService._price(p.price)

        listing_obj.save()

        availability_map = {
            "ready": "in stock",
            "on_way": "available for order",
            "waiting": "available for order",
            "prebooking": "available for order",
        }

        wa = f"https://wa.me/8801617063739?text=Interested+in+{p.brand}+{p.name}"

        item = {
            "method": "CREATE_OR_UPDATE",
            "data": {
                "id": str(listing_obj.id),
                "vehicle_id": str(listing_obj.id),
                "title": listing_obj.title[:150],
                "description": listing_obj.description[:5000],
                "availability": availability_map.get(p.stock_status, "in stock"),
                "condition": "used",
                "price": f"{listing_obj.price_bdt} BDT",
                "link": listing_obj.url or wa,
                "image_link": listing_obj.image_url,
                "image_alt_text": listing_obj.image_alt_text,
                "brand": p.brand,
                "year": p.model_year,
                "state_of_vehicle": "USED",
            },
        }

        extras = [
            i.effective_url
            for i in p.images.all()[1:8]
            if i.effective_url
        ]

        if extras:
            item["data"]["additional_image_link"] = extras

        resp = requests.post(
            f"{GRAPH_BASE}/{cat.catalog_id}/items_batch",
            params={"access_token": cat.access_token},
            json={
                "allow_upsert": True,
                "item_type": "VEHICLE",
                "requests": [item],
            },
            timeout=30,
        )

        resp.raise_for_status()
        result = resp.json()

        if "error" in result:
            raise Exception(result["error"])

        handles = result.get("handles", [])

        listing_obj.fb_item_id = handles[0] if handles else str(listing_obj.id)
        listing_obj.status = "synced"
        listing_obj.synced_at = timezone.now()

        listing_obj.save(update_fields=[
            "fb_item_id",
            "status",
            "synced_at",
        ])

        return result

    

    @staticmethod
    def sync_all_pending():
        from ..models import CatalogListing
        results=[]
        for l in CatalogListing.objects.filter(status__in=["pending","failed"]):
            try: results.append({"id":l.id,"ok":CatalogService.sync_listing(l)})
            except Exception as e: results.append({"id":l.id,"error":str(e)})
        return results

    @staticmethod
    def _desc(p)->str:
        lines = [
            "Car Earth – Baridhara, Dhaka","Direct Japanese Auction Import | Verified","",
            f"Brand: {p.brand}" if p.brand else "",
            f"Model: {p.name} {p.grade}".strip(),
            f"Year: {p.model_year}" if p.model_year else "",
            f"Engine: {p.engine}" if p.engine else "",
            f"Mileage: {p.mileage} KM" if p.mileage else "",
            f"Auction Grade: {p.get_auction_grade_display()}" if p.auction_grade else "",
            f"Color: {p.color}" if p.color else "","",
            f"Features: {p.features}" if p.features else "","",
            "WhatsApp: 01617-063739 | 01919-930460",
            "Plot-02, Road-18, Block-J, Baridhara, Dhaka",
        ]
        return "\n".join(l for l in lines if l is not None)

    @staticmethod
    def _price(s:str)->str:
        m = re.search(r"([\d.]+)\s*[Ll]ac", s)
        if m: return str(int(float(m.group(1))*100_000))
        d = re.sub(r"[^\d.]","",s)
        return str(int(float(d))) if d else "0"
