from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CaramboleRateViewSet,
    CaramboleSessionOrderViewSet,
    CaramboleTableViewSet,
    OrderViewSet,
)

router = DefaultRouter()

# Billiards (Carambole) Routes
router.register(r'carambole-tables', CaramboleTableViewSet, basename='carambole-table')
router.register(r'carambole-sessions', CaramboleSessionOrderViewSet, basename='carambole-session')
router.register(r'carambole-rates', CaramboleRateViewSet, basename='carambole-rate')

# Standard Food/Drink Orders (Registered last to avoid catching carambole paths)
router.register(r'standard-orders', OrderViewSet, basename='order')

urlpatterns = [
    path('', include(router.urls)),
]