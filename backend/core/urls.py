from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import StaffViewSet, CafeViewSet, FeedbackViewSet, ReviewViewSet, me, CustomAuthToken, demo_login, logout

router = DefaultRouter()
router.register('staff', StaffViewSet, basename='staff')
router.register('cafes', CafeViewSet, basename='cafes')
router.register('feedback', FeedbackViewSet, basename='feedback')
router.register('reviews', ReviewViewSet, basename='reviews')

urlpatterns = [
    path('me/', me, name='me'),
    path('login/', CustomAuthToken.as_view(), name='login'),
    path('demo-login/', demo_login, name='demo-login'),
    path('logout/', logout, name='logout'),
    path('', include(router.urls)),
]
