# accounts/models.py

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email required")

        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)

        return user


    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields["role"] = "admin"
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True")

        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True")

        return self.create_user(email, password, **extra_fields)



class User(AbstractUser):

    ROLE_CHOICES = (
        ("admin", "Admin"),
        ("author", "Author"),
        ("user", "User"),
    )

    username = None
    email = models.EmailField(unique=True)

    role = models.CharField(
                max_length=10,
                choices=ROLE_CHOICES,
                default="user"
            )

    # avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)

    phone = models.CharField(max_length=20, blank=True)

    bio = models.TextField(blank=True)

    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def is_admin(self):
        return self.role == "admin"

    def is_author(self):
        return self.role == "author"

    def is_user(self):
        return self.role == "user"

    def __str__(self):
        return self.email
    

class Profile(models.Model):

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="profile"
    )

    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)

    phone = models.CharField(max_length=20, blank=True)

    address = models.CharField(max_length=255, blank=True)

    bio = models.TextField(blank=True)

    website = models.URLField(blank=True)

    facebook = models.URLField(blank=True)

    created_at = models.DateTimeField(default=timezone.now)

    updated_at = models.DateTimeField(auto_now=True)


    def __str__(self):
        return f"Profile: {self.user.email}"
    