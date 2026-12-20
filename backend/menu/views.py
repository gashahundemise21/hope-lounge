from rest_framework import viewsets, permissions
from .models import Category, Item
from .serializers import CategorySerializer, ItemSerializer
from core.permissions import IsAdminUser

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        user = self.request.user
        cafe_id = self.request.query_params.get('cafe')
        
        # Staff see their own cafe's data
        if user.is_authenticated and hasattr(user, 'staff_profile'):
            return self.queryset.filter(cafe=user.staff_profile.cafe)
        
        # Customers see data for the specified cafe (prevents cross-cafe browsing)
        if cafe_id:
            return self.queryset.filter(cafe_id=cafe_id)
            
        # If no cafe specfied and not staff, return all (Allows public menu access)
        return self.queryset

    def perform_create(self, serializer):
        if hasattr(self.request.user, 'staff_profile'):
            serializer.save(cafe=self.request.user.staff_profile.cafe)
        elif self.request.user.is_superuser:
            serializer.save()

class ItemViewSet(viewsets.ModelViewSet):
    queryset = Item.objects.all()
    serializer_class = ItemSerializer

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        user = self.request.user
        cafe_id = self.request.query_params.get('cafe')
        
        if user.is_authenticated and hasattr(user, 'staff_profile'):
            return self.queryset.filter(cafe=user.staff_profile.cafe)
        
        # Public view: filter by cafe if provided, and always hide unavailable items
        queryset = self.queryset.filter(is_available=True)
        if cafe_id:
            queryset = queryset.filter(cafe_id=cafe_id)
        
        return queryset

    def perform_create(self, serializer):
        if hasattr(self.request.user, 'staff_profile'):
            serializer.save(cafe=self.request.user.staff_profile.cafe)
        elif self.request.user.is_superuser:
            serializer.save()
