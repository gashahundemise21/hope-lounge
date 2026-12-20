import jwt
import requests
from django.conf import settings
from django.core.cache import cache
from rest_framework import authentication, exceptions
from django.contrib.auth.models import User
from jwt.algorithms import RSAAlgorithm
import logging
import json

logger = logging.getLogger(__name__)

class BFFJWTAuthentication(authentication.BaseAuthentication):
    """
    Implements Phase 4 of the BFF Authentication Flow:
    1. Extracts oidc_access_token from the session.
    2. Validates the RSA signature using Keycloak's Public Keys (JWKS).
    3. Verifies standard JWT claims (exp, aud, iss).
    """

    def _get_jwks(self):
        jwks_url = settings.OIDC_OP_JWKS_ENDPOINT
        jwks = cache.get('oidc_jwks')
        if not jwks:
            try:
                response = requests.get(jwks_url, timeout=5)
                response.raise_for_status()
                jwks = response.json()
                cache.set('oidc_jwks', jwks, 3600) # Cache for 1 hour
            except Exception as e:
                logger.warning(f"Failed to fetch JWKS: {e}")
                return None
        return jwks

    def _get_public_key(self, token):
        jwks = self._get_jwks()
        if not jwks:
            return None
        
        try:
            unverified_header = jwt.get_unverified_header(token)
            kid = unverified_header.get('kid')
            
            for key in jwks.get('keys', []):
                if key.get('kid') == kid:
                    return RSAAlgorithm.from_jwk(json.dumps(key))
        except Exception as e:
            logger.warning(f"Public key extraction failed: { kid if 'kid' in locals() else 'N/A' }: {e}")
            
        return None

    def authenticate(self, request):
        # 1. Fetch token from session
        django_request = getattr(request, '_request', request)
        token = getattr(django_request, 'session', {}).get('oidc_access_token')
        
        # 2. If no JWT, pass through to SessionAuthentication (Phase 3 fallback)
        if not token:
            return None 

        # 3. Check for session-based user
        user = getattr(django_request, 'user', None)
        if not user or not user.is_authenticated:
            return None

        # 4. Validation & Signature Verification (RSA)
        public_key = self._get_public_key(token)
        if not public_key:
            logger.warning(f"BFF_AUTH: JWKS validation failed for user {user.username}")
            return None # Pass through to SessionAuth

        try:
            # Verify signature and standard claims
            payload = jwt.decode(
                token,
                public_key,
                algorithms=[settings.OIDC_RP_SIGN_ALGO],
                audience=settings.OIDC_RP_CLIENT_ID,
                issuer=settings.OIDC_OP_AUTHORIZATION_ENDPOINT.split('/protocol')[0]
            )
            
            # Phase 4 Success: Session is linked to valid cryptographic token
            return (user, token)

        except jwt.ExpiredSignatureError:
            logger.warning(f"BFF_AUTH: Token expired for user {user.username}")
            return None # Let SessionAuth decide (or it will 403 if CSRF fails)
        except Exception as e:
            logger.warning(f"BFF_AUTH: JWT Validation Error: {e}")
            return None

    def authenticate_header(self, request):
        return 'Session'
