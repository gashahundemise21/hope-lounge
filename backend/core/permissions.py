from rest_framework import permissions
import logging

logger = logging.getLogger(__name__)

class IsAdminUser(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            logger.warning(f"PERM: Access denied - User not authenticated. Path: {request.path}")
            return False
        if request.user.is_superuser:
            return True
        profile = getattr(request.user, 'staff_profile', None)
        if not profile or profile.role != 'ADMIN':
            logger.warning(f"PERM: Access denied - User {request.user.username} is not ADMIN (Role: {profile.role if profile else 'None'}). Path: {request.path}")
            return False
        return True

class IsKitchenOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        profile = getattr(request.user, 'staff_profile', None)
        return profile and profile.role in ['ADMIN', 'KITCHEN']

class IsStaffOrAbove(permissions.BasePermission):
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        profile = getattr(request.user, 'staff_profile', None)
        return profile and profile.role in ['ADMIN', 'KITCHEN', 'STAFF']
