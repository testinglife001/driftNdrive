from django.apps import apps
from django.contrib import admin

from social_media_manager.models import SocialAccount, SocialPlatform, SocialPostDraft, PlatformPage, PlatformToken


@admin.register(SocialPostDraft)
class SocialPostDraftAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "status", "account", "user", "created_at", "updated_at")
    list_filter = ("status", "created_at", "updated_at")
    search_fields = ("title", "caption", "account__account_name", "user__email")
    readonly_fields = ("created_at", "updated_at")
    autocomplete_fields = ("user", "account")
    ordering = ("-created_at",)


@admin.register(SocialAccount)
class SocialAccountAdmin(admin.ModelAdmin):
    list_display = ("id", "account_name", "platform", "user", "platform_user_id", "created_at")
    list_filter = ("platform", "created_at")
    search_fields = ("account_name", "platform_user_id", "user__email")
    autocomplete_fields = ("user", "platform")


@admin.register(SocialPlatform)
class SocialPlatformAdmin(admin.ModelAdmin):
    list_display = ("id", "username", "slug", "code", "is_active")
    list_filter = ("is_active",)
    search_fields = ("username", "slug", "code")


@admin.register(PlatformPage)
class PlatformPageAdmin(admin.ModelAdmin):
    list_display = ("id", "page_name", "page_id", "account", "created_at")
    search_fields = ("page_name", "page_id", "account__account_name")
    autocomplete_fields = ("account",)


@admin.register(PlatformToken)
class PlatformTokenAdmin(admin.ModelAdmin):
    list_display = ("id", "token_type", "account", "expires_at", "created_at")
    list_filter = ("token_type", "created_at")
    search_fields = ("token_type", "account__account_name")
    autocomplete_fields = ("account",)


app_config = apps.get_app_config('social_media_manager')
for model in app_config.get_models():
    try:
        admin.site.register(model)
    except admin.sites.AlreadyRegistered:
        pass
