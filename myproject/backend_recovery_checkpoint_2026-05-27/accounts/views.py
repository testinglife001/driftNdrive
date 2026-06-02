# accounts/views.py

from rest_framework import generics, permissions
from .models import User, Profile
from .serializers import (
    RegisterSerializer,
    UserSerializer,
    EmailLoginSerializer,
    ProfileSerializer
)
from rest_framework_simplejwt.views import TokenObtainPairView


class LoginView(TokenObtainPairView):
    serializer_class = EmailLoginSerializer



class RegisterView(generics.CreateAPIView):

    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]



class ProfileView(generics.RetrieveUpdateAPIView):

    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user.profile
    