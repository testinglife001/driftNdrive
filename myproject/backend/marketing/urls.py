# marketing/urls.py
from django.urls import path
from . import views
from .views_oauth import facebook_login, facebook_callback

urlpatterns = [
    path("products/",                          views.list_products,     name="marketing_list_products"),
    path("products/add/",                      views.add_product,       name="marketing_add_product"),
    path("products/<int:product_id>/content/", views.product_content,   name="marketing_product_content"),
    path("posts/",                             views.list_posts,        name="marketing_list_posts"),
    path("posts/<int:post_id>/publish/",       views.publish_post,      name="marketing_api_publish"),
    path("posts/<int:post_id>/regenerate/",    views.regenerate_post,   name="marketing_api_regenerate"),
    path("stories/create/",                    views.create_story,      name="marketing_create_story"),
    path("stories/<int:story_id>/publish/",    views.publish_story,     name="marketing_api_publish_story"),
    path("reels/create/",                      views.create_reel,       name="marketing_create_reel"),
    path("reels/<int:reel_id>/publish/",       views.publish_reel,      name="marketing_api_publish_reel"),
    path("catalog/sync/",                      views.sync_catalog,      name="marketing_sync_catalog"),
    path("groups/",                            views.list_groups,       name="marketing_list_groups"),
    path("groups/queue/",                      views.group_queue,       name="marketing_group_queue"),
    path("groups/queue/<int:item_id>/publish/", views.publish_group_item, name="marketing_publish_group_item"),
    path("groups/blast/",                      views.blast_groups,      name="marketing_blast_groups"),
    path("oauth/login/",                       facebook_login,          name="marketing_oauth_login"),
    path("oauth/callback/",                    facebook_callback,       name="marketing_oauth_callback"),
]
