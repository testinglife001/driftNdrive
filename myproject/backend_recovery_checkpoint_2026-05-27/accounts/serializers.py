# accounts/serializers.py
from rest_framework import serializers
from .models import User, Profile
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth.password_validation import validate_password


class RegisterSerializer(serializers.ModelSerializer):

    password = serializers.CharField(
        write_only=True,
        validators=[validate_password]
    )

    class Meta:
        model = User
        fields = (
            "email",
            "password",
            "first_name",
            "last_name",
        )

    def validate_email(self, value):

        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Email already registered")

        return value

    def create(self, validated_data):

        password = validated_data.pop("password")

        validated_data["email"] = validated_data["email"].lower()

        user = User(**validated_data)
        user.role = "user"
        user.set_password(password)
        user.save()

        return user


class EmailLoginSerializer(TokenObtainPairSerializer):

    username_field = User.EMAIL_FIELD

    def validate(self, attrs):

        attrs["username"] = attrs.get("email")

        data = super().validate(attrs)

        profile = getattr(self.user, "profile", None)
        avatar = profile.avatar.url if profile and profile.avatar else None

        data["user"] = {
            "id": self.user.id,
            "email": self.user.email,
            "role": self.user.role,
            "name": self.user.first_name,
            "avatar": avatar
        }

        return data


class ProfileSerializer(serializers.ModelSerializer):

    user = serializers.ReadOnlyField(source="user.email")

    class Meta:
        model = Profile
        fields = (
            "id",
            "user",
            "avatar",
            "phone",
            "address",
            "bio",
            "website",
            "facebook",
        )


class UserSerializer(serializers.ModelSerializer):

    profile = ProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "role",
            "profile",
        )
    
