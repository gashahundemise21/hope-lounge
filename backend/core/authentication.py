from mozilla_django_oidc.auth import OIDCAuthenticationBackend
from .models import StaffProfile, Cafe
from django.contrib.auth.models import User

class KeycloakOIDCAuthenticationBackend(OIDCAuthenticationBackend):
    def create_user(self, claims):
        user = super(KeycloakOIDCAuthenticationBackend, self).create_user(claims)
        
        # Set is_staff to True for Admin Dashboard access
        user.is_staff = True
        user.save()

        # Create Staff Profile (Role Mapping)
        cafe = Cafe.objects.first()
        if not cafe:
            cafe = Cafe.objects.create(name="Hope Lounge")
            
        role = 'STAFF'
        # Simple Role Mapping: If Keycloak says admin, make them ADMIN
        if 'admin' in claims.get('roles', []) or 'admin' in claims.get('resource_access', {}).get('qr-frontend', {}).get('roles', []):
            role = 'ADMIN'
            
        StaffProfile.objects.create(user=user, cafe=cafe, role=role)
        return user

    def update_user(self, user, claims):
        # Update user roles on subsequent logins if needed
        # For now, just return user
        return user
