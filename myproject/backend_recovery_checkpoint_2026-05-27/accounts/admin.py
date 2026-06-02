# accounts/admin.py

from django.contrib import admin
from .models import User, Profile




@admin.register(User)
class UserAdmin(admin.ModelAdmin):

    list_display = (
        "email",
        "role",
        "is_staff",
        "is_active",
        "created_at"
    )

    list_filter = ("role", "is_staff")

    search_fields = ("email",)

    ordering = ("-created_at",)


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):

    list_display = ("user","phone","created_at")

