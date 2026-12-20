import json

from django.conf import settings
from django.http import JsonResponse

SAFE_METHODS = {'GET', 'HEAD', 'OPTIONS'}

# Endpoints the public demo account may never change: accounts, passwords, cafe details.
LOCKED_PREFIXES = ('/api/core/staff/', '/api/core/cafes/', '/api/core/me/')
# Menu content is public, so the demo may only flip an item's availability.
MENU_PREFIX = '/api/menu/'
MENU_ALLOWED_FIELDS = {'is_available'}


class DemoGuardMiddleware:
    """
    Keeps the public "Try the demo" account from defacing the live site.

    The demo account can explore every screen and use the operational features
    (order statuses, availability toggles, carambole sessions); writes that would
    change public text, images or accounts are refused with a friendly message.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if self._is_blocked(request):
            return JsonResponse(
                {'detail': 'This action is turned off in the public demo.', 'demo': True},
                status=403,
            )
        return self.get_response(request)

    @staticmethod
    def _is_demo_user(request):
        user = getattr(request, 'user', None)
        return (
            settings.DEMO_MODE
            and user is not None
            and user.is_authenticated
            and user.username == settings.DEMO_USERNAME
        )

    def _is_blocked(self, request):
        if request.method in SAFE_METHODS or not self._is_demo_user(request):
            return False
        path = request.path
        if path.startswith(LOCKED_PREFIXES):
            return True
        if path.startswith(MENU_PREFIX):
            return not (request.method == 'PATCH' and self._only_touches_availability(request))
        return False

    @staticmethod
    def _only_touches_availability(request):
        if request.content_type != 'application/json':
            return False
        try:
            body = json.loads(request.body or b'{}')
        except (ValueError, UnicodeDecodeError):
            return False
        return isinstance(body, dict) and bool(body) and set(body) <= MENU_ALLOWED_FIELDS
