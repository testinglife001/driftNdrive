# accounts/views.py

from rest_framework import generics, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from social_django.utils import load_backend, load_strategy
from social_core.exceptions import MissingBackend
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


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def facebook_login(request):
    access_token = request.data.get('access_token')
    if not access_token:
        return Response({'error': 'access_token is required'}, status=status.HTTP_400_BAD_REQUEST)

    strategy = load_strategy(request)
    try:
        backend = load_backend(strategy, 'facebook', redirect_uri=None)
    except MissingBackend:
        return Response({'error': 'Invalid backend'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = backend.do_auth(access_token)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

    if user:
        if not user.is_active:
            return Response({'error': 'User is inactive'}, status=status.HTTP_400_BAD_REQUEST)
        
        refresh = RefreshToken.for_user(user)
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        })
    else:
        return Response({'error': 'Authentication failed'}, status=status.HTTP_400_BAD_REQUEST)


class RegisterView(generics.CreateAPIView):

    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]



class ProfileView(generics.RetrieveUpdateAPIView):

    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user.profile
    