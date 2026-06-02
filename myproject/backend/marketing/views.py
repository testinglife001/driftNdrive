# marketing/views.py
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework import status as http_status

from .models import (Product, ProductImage, GeneratedPost, FacebookStory,
                     FacebookReel, FacebookCatalog, CatalogListing, FacebookPage, GroupPostQueue)
from .tasks import (generate_post_only, generate_and_publish_post, publish_post_to_facebook,
                    regenerate_post_new_version, generate_story_draft, publish_facebook_story,
                    generate_reel_draft, publish_facebook_reel, create_catalog_listing_for_product,
                    queue_groups_for_product, full_content_blast)

def _require_active_page_api():
    if not FacebookPage.objects.filter(active=True).exists():
        return Response(
            {"error": "No active Facebook Page found. Please add and activate a FacebookPage first."},
            status=http_status.HTTP_400_BAD_REQUEST,
        )
    return None


@api_view(["POST"])
@permission_classes([IsAdminUser])
def add_product(request):
    missing_page = _require_active_page_api()
    if missing_page:
        return missing_page
    d = request.data
    p = Product.objects.create(
        name=d.get("name",""), brand=d.get("brand",""), model_year=d.get("model_year",""),
        grade=d.get("grade",""), color=d.get("color",""), interior_color=d.get("interior_color",""),
        stock_code=d.get("stock_code",""), chassis_number=d.get("chassis_number",""),
        reference=d.get("reference",""), price=str(d.get("price","0")), engine=d.get("engine",""),
        horsepower=d.get("horsepower",""), fuel_type=d.get("fuel_type",""),
        transmission=d.get("transmission",""), drive_type=d.get("drive_type",""),
        mileage=d.get("mileage",""), fuel_economy=d.get("fuel_economy",""),
        body_type=d.get("body_type",""), seating=d.get("seating",""),
        wheel_size=d.get("wheel_size",""), airbags=d.get("airbags",""),
        infotainment=d.get("infotainment",""), safety_systems=d.get("safety_systems",""),
        auction_grade=d.get("auction_grade",""), stock_status=d.get("stock_status","ready"),
        features=d.get("features",""), special_offers=d.get("special_offers",""),
        target_audience=d.get("target_audience",""), post_tone=d.get("post_tone","standard"),
        post_language=d.get("post_language","mixed"), category=d.get("category",""),
        location=d.get("location","Baridhara, Dhaka"),
    )
    for img in d.get("images",[]):
        ProductImage.objects.create(product=p, image_url=img.get("image_url",""),
                                     caption=img.get("caption",""), order=img.get("order",0))
    opts = d.get("publish_options",{})
    full_content_blast.delay(p.id, {
        "page_post": opts.get("page_post",True), "story": opts.get("story",True),
        "reel": opts.get("reel",True), "banner": opts.get("banner",True),
        "queue_groups": opts.get("queue_groups",True),
        "sync_catalog": opts.get("sync_catalog",False), "catalog_id": opts.get("catalog_id"),
    })
    return Response({"message":"Product created. Draft generation started.", "product_id":p.id,
                     "slug":p.slug}, status=http_status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def list_products(request):
    return Response([{
        "id":p.id,"slug":p.slug,"name":p.display_name,"price":p.price,
        "stock_status":p.stock_status,"post_tone":p.post_tone,"created_at":p.created_at,
    } for p in Product.objects.all()])


@api_view(["GET"])
@permission_classes([IsAdminUser])
def product_content(request, product_id):
    """Return all generated content grouped by product."""
    p = Product.objects.get(id=product_id)
    return Response({
        "product":  {"id":p.id,"slug":p.slug,"name":p.display_name},
        "posts":    [{"id":x.id,"slug":x.slug,"version":x.version,"status":x.status} for x in p.posts.all()],
        "stories":  [{"id":x.id,"slug":x.slug,"version":x.version,"status":x.status} for x in p.stories.all()],
        "reels":    [{"id":x.id,"slug":x.slug,"version":x.version,"status":x.status} for x in p.reels.all()],
        "banners":  [{"id":x.id,"slug":x.slug,"version":x.version,"status":x.status} for x in p.banner_videos.all()],
        "listings": [{"id":x.id,"slug":x.slug,"version":x.version,"status":x.status} for x in p.catalog_listings.all()],
        "groups":   [{"id":x.id,"slug":x.slug,"version":x.version,"status":x.status} for x in p.group_queue.all()],
    })


@api_view(["GET"])
@permission_classes([IsAdminUser])
def list_posts(request):
    return Response([{
        "id":p.id,"slug":p.slug,"product":str(p.product),"version":p.version,
        "status":p.status,"created_at":p.created_at,
    } for p in GeneratedPost.objects.select_related("product").all()])


@api_view(["POST"])
@permission_classes([IsAdminUser])
def publish_post(request, post_id):
    missing_page = _require_active_page_api()
    if missing_page:
        return missing_page
    if not GeneratedPost.objects.filter(id=post_id).exists():
        return Response({"error":"Not found"}, status=404)
    # publish_post_to_facebook.delay(post_id)
    from .tasks import publish_post_full
    publish_post_full.delay(post_id)
    return Response({"message":f"Post {post_id} queued for publishing."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def regenerate_post(request, post_id):
    post = GeneratedPost.objects.filter(id=post_id).first()
    if not post:
        return Response({"error":"Not found"}, status=404)
    regenerate_post_new_version.delay(post.product_id, publish=False)
    return Response({"message":"New version draft queued."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def create_story(request):
    missing_page = _require_active_page_api()
    if missing_page:
        return missing_page
    pid  = request.data.get("product_id")
    pgid = request.data.get("page_id")
    if not pid: return Response({"error":"product_id required"}, status=400)
    sid = generate_story_draft.delay(pid, pgid)
    return Response({"message":"Story draft queued."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def publish_story(request, story_id):
    missing_page = _require_active_page_api()
    if missing_page:
        return missing_page
    if not FacebookStory.objects.filter(id=story_id).exists():
        return Response({"error":"Not found"}, status=404)
    publish_facebook_story.delay(story_id)
    return Response({"message":f"Story {story_id} queued."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def create_reel(request):
    missing_page = _require_active_page_api()
    if missing_page:
        return missing_page
    pid  = request.data.get("product_id")
    vurl = request.data.get("video_url","")
    pgid = request.data.get("page_id")
    if not pid: return Response({"error":"product_id required"}, status=400)
    generate_reel_draft.delay(pid, vurl, pgid)
    return Response({"message":"Reel draft queued."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def publish_reel(request, reel_id):
    missing_page = _require_active_page_api()
    if missing_page:
        return missing_page
    if not FacebookReel.objects.filter(id=reel_id).exists():
        return Response({"error":"Not found"}, status=404)
    publish_facebook_reel.delay(reel_id)
    return Response({"message":f"Reel {reel_id} queued."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def sync_catalog(request):
    pid = request.data.get("product_id")
    cid = request.data.get("catalog_id")
    if not pid or not cid: return Response({"error":"product_id and catalog_id required"}, status=400)
    create_catalog_listing_for_product.delay(pid, cid)
    return Response({"message":"Catalog sync queued."})


@api_view(["GET"])
@permission_classes([IsAdminUser])
def list_groups(request):
    from .models import FacebookGroup
    groups = FacebookGroup.objects.filter(active=True)
    return Response([{
        "id": g.id, "name": g.name, "group_id": g.group_id, "group_url": g.group_url, "post_as_page": g.post_as_page
    } for g in groups])


@api_view(["POST"])
@permission_classes([IsAdminUser])
def publish_group_item(request, item_id):
    from .tasks import publish_group_post
    if not GroupPostQueue.objects.filter(id=item_id).exists():
        return Response({"error": "Not found"}, status=404)
    publish_group_post.delay(item_id)
    return Response({"message": f"Group post {item_id} queued for publishing."})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def blast_groups(request):
    """
    Creates GroupPostQueue items for multiple groups and queues them for publishing.
    """
    from .services.groups_service import GroupsService
    from .tasks import publish_group_post
    
    product_id = request.data.get("product_id")
    group_ids = request.data.get("group_ids", [])  # List of internal FacebookGroup IDs
    
    if not product_id or not group_ids:
        return Response({"error": "product_id and group_ids are required"}, status=400)
    
    try:
        product = Product.objects.get(id=product_id)
        from .models import FacebookGroup
        groups = FacebookGroup.objects.filter(id__in=group_ids, active=True)
        
        queued_items = GroupsService.queue_product_for_groups(product, groups=groups)
        
        # Optionally trigger publishing immediately for all
        for item in queued_items:
            publish_group_post.delay(item.id)
            
        return Response({
            "message": f"Queued and started publishing to {len(queued_items)} groups.",
            "count": len(queued_items)
        })
    except Product.DoesNotExist:
        return Response({"error": "Product not found"}, status=404)
    except Exception as e:
        return Response({"error": str(e)}, status=500)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def group_queue(request):
    from .services.groups_service import GroupsService
    items = GroupsService.get_daily_brief()
    return Response([{
        "id":i.id,"slug":i.slug,"product":str(i.product),"group":i.group.name,
        "post_text":i.post_text,"scheduled_for":i.scheduled_for,"group_url":i.group.group_url,
    } for i in items])
