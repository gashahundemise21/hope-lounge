from rest_framework import serializers
from django.utils import timezone
from .models import CaramboleRate, CaramboleSessionOrder, CaramboleTable, Order, OrderItem

# ==========================================
# 1. STANDARD CAFE ORDER SERIALIZERS
# ==========================================
class OrderItemSerializer(serializers.ModelSerializer):
    item_name = serializers.ReadOnlyField(source='item.name')
    item_name_am = serializers.ReadOnlyField(source='item.name_am')
    item_name_om = serializers.ReadOnlyField(source='item.name_om')

    class Meta:
        model = OrderItem
        fields = ['id', 'item', 'item_name', 'item_name_am', 'item_name_om', 'quantity', 'price']

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    
    class Meta:
        model = Order
        fields = '__all__'
        read_only_fields = ['total_price', 'status', 'payment_status', 'transaction_reference']

    def validate_table_number(self, value):
        if value:
            import re
            value = re.sub('<[^<]+?>', '', value.strip())[:10]
        return value


# ==========================================
# 2. CARAMBOLE (BILLIARDS) SERIALIZERS
# ==========================================

class CaramboleTableSerializer(serializers.ModelSerializer):
    """
    Powers the UI by calculating live status, queue depth, 
    and exactly when the table will be free next.
    """
    is_available = serializers.SerializerMethodField()
    queue_length = serializers.SerializerMethodField()
    current_session_end = serializers.SerializerMethodField()
    next_available_at = serializers.SerializerMethodField()

    class Meta:
        model = CaramboleTable
        fields = [
            'id', 'uuid', 'cafe', 'code', 'name', 'is_active',
            'is_available', 'queue_length', 'current_session_end', 'next_available_at'
        ]
        read_only_fields = ['created_at', 'updated_at']

    def _scheduled_orders(self, obj):
        return obj.session_orders.filter(status__in=['active', 'queued']).order_by('start_time')

    def get_is_available(self, obj):
        return obj.get_active_session() is None

    def get_queue_length(self, obj):
        return obj.session_orders.filter(status='queued').count()

    def get_current_session_end(self, obj):
        active_order = obj.get_active_session()
        return active_order.end_time if active_order else None

    def get_next_available_at(self, obj):
        """Calculates the end of the very last person in the queue."""
        last_order = self._scheduled_orders(obj).order_by('-end_time').first()
        return last_order.end_time if last_order else timezone.now()


class CaramboleSessionOrderSerializer(serializers.ModelSerializer):
    """
    Handles individual bookings. Ensures customer names are provided 
    and calculates how long a user has to wait.
    """
    table_uuid = serializers.ReadOnlyField(source='table.uuid')
    table_code = serializers.ReadOnlyField(source='table.code')
    estimated_wait_minutes = serializers.SerializerMethodField()

    class Meta:
        model = CaramboleSessionOrder
        fields = [
            'id', 'uuid', 'table', 'table_uuid', 'table_code', 'customer_name',
            'duration_minutes', 'extended_minutes', 'queue_position',
            'status', 'start_time', 'end_time', 'estimated_wait_minutes',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'extended_minutes', 'queue_position', 'status', 
            'start_time', 'end_time', 'created_at', 'updated_at'
        ]
        # Requirement: Name identity is required
        extra_kwargs = {
            'customer_name': {'required': True, 'allow_blank': False},
        }

    def validate_duration_minutes(self, value):
        if value < 60:
            raise serializers.ValidationError("Package duration must be at least 60 minutes.")
        return value

    def get_estimated_wait_minutes(self, obj):
        now = timezone.now()
        if obj.start_time <= now:
            return 0
        return int((obj.start_time - now).total_seconds() // 60)


class SessionExtensionSerializer(serializers.Serializer):
    """Used for the Admin action to add more time to a game."""
    additional_minutes = serializers.IntegerField(min_value=1)


class CaramboleRateSerializer(serializers.ModelSerializer):
    """Used to show the pricing packages (60m, 120m, etc) to customers."""
    class Meta:
        model = CaramboleRate
        fields = ['id', 'cafe', 'duration_minutes', 'price', 'is_active']
        read_only_fields = ['cafe', 'created_at', 'updated_at']