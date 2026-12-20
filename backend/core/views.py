from rest_framework import viewsets, permissions, response, decorators, exceptions
from django.contrib.auth.models import User
from .models import Cafe, StaffProfile, Feedback, Review
from .serializers import UserSerializer, CafeSerializer, FeedbackSerializer, ReviewSerializer
from .permissions import IsAdminUser
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.authtoken.models import Token

class StaffViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().select_related('staff_profile', 'staff_profile__cafe')
    serializer_class = UserSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        user = self.request.user
        
        # Superusers see everything
        if user.is_superuser:
            return self.queryset
            
        # Cafe admins only see their own staff
        profile = getattr(user, 'staff_profile', None)
        if profile and profile.role == 'ADMIN':
            return self.queryset.filter(staff_profile__cafe=profile.cafe)
            
        # Others see nothing
        return User.objects.none()

class CafeViewSet(viewsets.ModelViewSet):
    queryset = Cafe.objects.all()
    serializer_class = CafeSerializer
    # Only true Django admins (superusers) or Cafe Admins can manage cafe entities
    permission_classes = [IsAdminUser] 

class FeedbackViewSet(viewsets.ModelViewSet):
    queryset = Feedback.objects.all().order_by('-created_at')
    serializer_class = FeedbackSerializer
    authentication_classes = [] # Disable auth to prevent 401/CSRF issues on public endpoint
    permission_classes = [permissions.AllowAny] 

    def perform_create(self, serializer):
        feedback = serializer.save()
        # Auto-convert to Review for public visibility (per user request)
        Review.objects.create(
            name="Anonymous Guest",
            rating=feedback.rating,
            text=feedback.message,
            is_approved=True
        )

class ReviewViewSet(viewsets.ModelViewSet):
    queryset = Review.objects.filter(is_approved=True).order_by('-created_at')
    serializer_class = ReviewSerializer
    authentication_classes = [] # Disable auth for public reading
    permission_classes = [permissions.AllowAny] 
    
    def get_permissions(self):
        if self.action in ['create', 'list']:
            return [permissions.AllowAny()] # Allow public to post and see approved reviews
        return super().get_permissions()

from django.conf import settings
from django.contrib.auth import logout as django_logout
from django.middleware.csrf import get_token


def ensure_staff_profile(user):
    """Every dashboard user needs a profile; superusers are always cafe admins."""
    profile = getattr(user, 'staff_profile', None)
    if profile:
        if user.is_superuser and profile.role != 'ADMIN':
            profile.role = 'ADMIN'
            profile.save(update_fields=['role'])
        return profile
    cafe = Cafe.objects.first() or Cafe.objects.create(name="Hope Lounge")
    role = 'ADMIN' if user.is_superuser else 'STAFF'
    profile, _ = StaffProfile.objects.get_or_create(user=user, defaults={'cafe': cafe, 'role': role})
    user.staff_profile = profile
    return profile

@decorators.api_view(['GET', 'PATCH'])
@decorators.permission_classes([permissions.AllowAny])
def me(request):
    demo = {'demo_mode': settings.DEMO_MODE, 'demo_login': settings.DEMO_LOGIN}
    if not request.user.is_authenticated:
        return response.Response({'authenticated': False, **demo}, status=200)

    ensure_staff_profile(request.user)
    demo['is_demo_user'] = settings.DEMO_MODE and request.user.username == settings.DEMO_USERNAME

    if request.method == 'PATCH':
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            data = {**serializer.data, 'authenticated': True, 'csrf_token': get_token(request), **demo}
            return response.Response(data)
        return response.Response(serializer.errors, status=400)

    serializer = UserSerializer(request.user)
    data = {**serializer.data, 'authenticated': True, 'csrf_token': get_token(request), **demo}
    return response.Response(data)

from django.contrib.auth import login as django_login
from rest_framework.throttling import AnonRateThrottle

class CustomAuthToken(ObtainAuthToken):
    throttle_classes = [AnonRateThrottle]
    throttle_scope = 'login'
    permission_classes = [permissions.AllowAny] # Explicitly allow authentication for everyone
    authentication_classes = [] # Disable default auth classes to avoid CSRF/recursion on login

    def post(self, request, *args, **kwargs):
        # Access underlying request for django_login
        django_request = getattr(request, '_request', request)
        serializer = self.serializer_class(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        token, created = Token.objects.get_or_create(user=user)
        
        # Set session cookie for BFF (Backend for Frontend) flow
        django_login(django_request, user)
        
        profile = ensure_staff_profile(user)
        return response.Response({
            'user_id': user.pk,
            'username': user.username,
            'role': profile.role,
        })


class DemoLoginThrottle(AnonRateThrottle):
    scope = 'login'


@decorators.api_view(['POST'])
@decorators.authentication_classes([])
@decorators.permission_classes([permissions.AllowAny])
@decorators.throttle_classes([DemoLoginThrottle])
def demo_login(request):
    """One-click sign-in to the seeded demo account (only when DEMO_LOGIN is on)."""
    if not settings.DEMO_LOGIN:
        return response.Response({'detail': 'The demo login is turned off.'}, status=404)
    user = User.objects.filter(username=settings.DEMO_USERNAME, is_active=True).first()
    if not user:
        return response.Response({'detail': 'The demo account has not been seeded yet.'}, status=503)
    django_login(request._request, user, backend='django.contrib.auth.backends.ModelBackend')
    profile = ensure_staff_profile(user)
    return response.Response({'username': user.username, 'role': profile.role})


@decorators.api_view(['POST'])
@decorators.authentication_classes([])
@decorators.permission_classes([permissions.AllowAny])
def logout(request):
    """End the dashboard session. Works with or without Keycloak."""
    django_logout(request._request)
    return response.Response({'authenticated': False})
