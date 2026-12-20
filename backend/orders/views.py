from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from rest_framework.decorators import action, authentication_classes, permission_classes
from rest_framework.authentication import SessionAuthentication, TokenAuthentication
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.db import transaction

from .models import CaramboleRate, CaramboleSessionOrder, CaramboleTable, Order, OrderItem
from .serializers import (
    CaramboleRateSerializer,
    CaramboleSessionOrderSerializer,
    CaramboleTableSerializer,
    OrderSerializer,
    SessionExtensionSerializer,
)
from .services import CaramboleQueueService
from .kafka_utils import publish_order_event
from menu.models import Item

from core.permissions import IsStaffOrAbove
from .chapa import Chapa


MAX_ITEMS_PER_ORDER = 20


def error_message(exc):
    """Flatten a Django ValidationError into one human-readable sentence."""
    if hasattr(exc, 'message_dict'):
        messages = [m for msgs in exc.message_dict.values() for m in msgs]
    else:
        messages = list(getattr(exc, 'messages', [])) or [str(exc)]
    return ' '.join(messages)


# Custom authentication class that doesn't enforce CSRF
class CsrfExemptSessionAuthentication(SessionAuthentication):
    """
    SessionAuthentication without CSRF enforcement.
    Use this for public API endpoints.
    """
    def enforce_csrf(self, request):
        return  # Skip CSRF check


# ==========================================
# 1. STANDARD FOOD/DRINK ORDERS
# ==========================================
class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.prefetch_related('items__item').order_by('-created_at')
    serializer_class = OrderSerializer
    throttle_scope = 'burst'
    lookup_field = 'uuid'
    
    def get_permissions(self):
        if self.action in ['create', 'verify', 'webhook', 'retrieve']:
            return [permissions.AllowAny()]
        return [IsStaffOrAbove()]
    
    def get_authenticators(self):
        # DRF picks authenticators before it sets self.action, so resolve the action
        # from the router's method map. Guests placing an order need no CSRF token.
        action_map = getattr(self, 'action_map', None) or {}
        request = getattr(self, 'request', None)  # None during API schema generation
        if request is not None and action_map.get(request.method.lower()) == 'create':
            return [CsrfExemptSessionAuthentication()]
        return super().get_authenticators()

    def get_queryset(self):
        user = self.request.user
        if self.action == 'retrieve':
            return self.queryset
        if user.is_authenticated and hasattr(user, 'staff_profile'):
            return self.queryset.filter(cafe=user.staff_profile.cafe)
        return self.queryset.none()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        table_number = serializer.validated_data.get('table_number')
        payment_method = serializer.validated_data.get('payment_method', 'pay_at_counter')

        # Validate the cart before touching the database: known, available items and
        # positive whole-number quantities. Prices always come from the database.
        lines = []
        for entry in request.data.get('items') or []:
            try:
                item_id = int(entry.get('id'))
                quantity = int(entry.get('quantity', 1))
            except (AttributeError, TypeError, ValueError):
                return Response({"error": "Each cart item needs a numeric id and quantity."}, status=400)
            if quantity < 1:
                return Response({"error": "Quantities must be at least 1."}, status=400)
            item = Item.objects.filter(id=item_id, is_available=True).first()
            if not item:
                return Response({"error": "One of the items is no longer available."}, status=400)
            lines.append((item, quantity))

        if not lines:
            return Response({"error": "Your cart is empty."}, status=400)
        if sum(quantity for _, quantity in lines) > MAX_ITEMS_PER_ORDER:
            return Response({"error": f"Maximum of {MAX_ITEMS_PER_ORDER} items allowed"}, status=400)

        with transaction.atomic():
            order = Order.objects.create(
                table_number=table_number, cafe=lines[0][0].cafe, payment_method=payment_method
            )
            OrderItem.objects.bulk_create([
                OrderItem(order=order, item=item, quantity=quantity, price=item.price)
                for item, quantity in lines
            ])
            order.total_price = sum(item.price * quantity for item, quantity in lines)
            order.save(update_fields=['total_price'])
        
        checkout_url = Chapa.initialize_payment(order) if payment_method != 'pay_at_counter' else None
        
        serializer = self.get_serializer(order)
        publish_order_event(serializer.data)
        
        response_data = serializer.data
        if checkout_url:
            response_data['checkout_url'] = checkout_url
        return Response(response_data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='set-status')
    def set_status(self, request, uuid=None):
        """Staff move an order along the kitchen board (pending -> confirmed -> ready -> completed)."""
        order = self.get_object()
        new_status = request.data.get('status')
        if new_status not in dict(Order.STATUS_CHOICES):
            return Response({"error": "Unknown order status."}, status=400)
        order.status = new_status
        order.save(update_fields=['status', 'updated_at'])
        return Response(self.get_serializer(order).data)

    @staticmethod
    def _confirm_if_paid(tx_ref):
        """Mark the order paid only after Chapa itself confirms the transaction."""
        order = Order.objects.filter(transaction_reference=tx_ref).first() if tx_ref else None
        if order and order.payment_status != 'success' and Chapa.verify_payment(tx_ref):
            order.payment_status, order.status = 'success', 'confirmed'
            order.save(update_fields=['payment_status', 'status', 'updated_at'])
        return order

    @action(detail=False, methods=['get'])
    def verify(self, request):
        """Called by the order-status page when the customer returns from checkout."""
        order = self._confirm_if_paid(request.query_params.get('reference'))
        if not order:
            return Response({"error": "Order not found"}, status=404)
        return Response({"uuid": order.uuid, "status": order.payment_status, "order_status": order.status})

    @action(detail=False, methods=['get', 'post'], authentication_classes=[])
    def webhook(self, request):
        """Chapa callback. The payload is never trusted; we re-verify with Chapa's API."""
        tx_ref = (request.data.get('tx_ref') or request.data.get('trx_ref')
                  or request.query_params.get('trx_ref') or request.query_params.get('tx_ref'))
        self._confirm_if_paid(tx_ref)
        return Response({"received": True})


# ==========================================
# 2. CARAMBOLE (BILLIARDS) TABLES
# ==========================================
class CaramboleTableViewSet(viewsets.ModelViewSet):
    queryset = CaramboleTable.objects.select_related('cafe').all().order_by('code')
    serializer_class = CaramboleTableSerializer
    lookup_field = 'uuid'

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'ready_notification']:
            return [permissions.AllowAny()]
        return [IsStaffOrAbove()]

    def get_queryset(self):
        queryset = self.queryset
        cafe_id = self.request.query_params.get('cafe')
        user = self.request.user
        
        if user.is_authenticated and hasattr(user, 'staff_profile'):
            return queryset.filter(cafe=user.staff_profile.cafe)
        
        queryset = queryset.filter(is_active=True)
        if cafe_id:
            queryset = queryset.filter(cafe_id=cafe_id)
        return queryset

    @action(detail=True, methods=['get'], url_path='ready-notification',
            url_name='ready-notification', permission_classes=[permissions.AllowAny])
    def ready_notification(self, request, uuid=None):
        """Check if a table is ready for the next player."""
        table = self.get_object()
        next_order = CaramboleQueueService.notify_if_table_ready(table)
        return Response({
            "ready": next_order is not None,
            "next_order": CaramboleSessionOrderSerializer(next_order).data if next_order else None
        })


# ==========================================
# 3. CARAMBOLE (BILLIARDS) SESSIONS
# ==========================================
class CaramboleSessionOrderViewSet(viewsets.ModelViewSet):
    queryset = CaramboleSessionOrder.objects.select_related('table', 'table__cafe').all().order_by('-created_at')
    serializer_class = CaramboleSessionOrderSerializer
    lookup_field = 'uuid'
    
    # CRITICAL: Override authentication for public endpoints
    authentication_classes = [CsrfExemptSessionAuthentication]

    def get_permissions(self):
        if self.action in ['create', 'retrieve', 'queue_status']:
            return [permissions.AllowAny()]
        return [IsStaffOrAbove()]

    def create(self, request, *args, **kwargs):
        """Places a new order or joins the queue (Enforces 10-minute rule)."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order = CaramboleQueueService.create_order(
                table=serializer.validated_data['table'],
                duration_minutes=serializer.validated_data['duration_minutes'],
                customer_name=serializer.validated_data.get('customer_name', ''),
            )
            output_serializer = self.get_serializer(order)
            return Response(output_serializer.data, status=status.HTTP_201_CREATED)
        except ValidationError as exc:
            return Response({"error": error_message(exc)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def extend(self, request, uuid=None):
        """Admin logic to extend session time."""
        order = self.get_object()
        serializer = SessionExtensionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            updated_order = CaramboleQueueService.extend_session(
                order, serializer.validated_data['additional_minutes']
            )
            return Response(self.get_serializer(updated_order).data)
        except ValidationError as exc:
            return Response({"error": error_message(exc)}, status=400)

    @action(detail=True, methods=['post'])
    def cancel(self, request, uuid=None):
        """Admin ability to cancel an active or queued session."""
        order = self.get_object()
        try:
            CaramboleQueueService.cancel_order(order)
            return Response({"status": "order cancelled successfully"}, status=200)
        except ValidationError as exc:
            return Response({"error": error_message(exc)}, status=400)

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def queue_status(self, request):
        """Requirement: See who is playing and who is in line."""
        table_uuid = request.query_params.get('table_uuid')
        table = CaramboleTable.objects.filter(uuid=table_uuid, is_active=True).first()
        if not table: 
            return Response({"error": "Table not found"}, status=404)
        
        CaramboleQueueService.sync_table_schedule(table)
        
        active_order = table.get_active_session()
        queue_orders = table.session_orders.filter(status='queued').order_by('start_time', 'created_at')
        
        return Response({
            "table_code": table.code,
            "is_available": active_order is None,
            "active_order": self.get_serializer(active_order).data if active_order else None,
            "queue": self.get_serializer(queue_orders, many=True).data,
            "queue_length": queue_orders.count()
        })


# ==========================================
# 4. CARAMBOLE (BILLIARDS) RATES
# ==========================================
class CaramboleRateViewSet(viewsets.ModelViewSet):
    queryset = CaramboleRate.objects.select_related('cafe').all().order_by('duration_minutes')
    serializer_class = CaramboleRateSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [permissions.AllowAny()]
        return [IsStaffOrAbove()]

    def get_queryset(self):
        cafe_id = self.request.query_params.get('cafe')
        user = self.request.user
        if user.is_authenticated and hasattr(user, 'staff_profile'):
            return self.queryset.filter(cafe=user.staff_profile.cafe)
            
        queryset = self.queryset.filter(is_active=True)
        if cafe_id:
            queryset = queryset.filter(cafe_id=cafe_id)
        return queryset

    def perform_create(self, serializer):
        serializer.save(cafe=self.request.user.staff_profile.cafe)