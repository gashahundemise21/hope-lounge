import uuid
from django.db import models
from django.utils import timezone

# Assuming these are in your core and menu apps
from core.models import Cafe, CafewiseManager
from menu.models import Item

# ==========================================
# 1. STANDARD CAFE ORDERS
# ==========================================
class Order(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('ready', 'Ready'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    
    PAYMENT_CHOICES = [
        ('pay_at_counter', 'Pay at Counter'),
        ('telebirr', 'Telebirr'),
        ('cbe_birr', 'CBE Birr'),
        ('awash_bank', 'Awash Bank'),
        ('boa', 'Bank of Abyssinia'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('success', 'Success'),
        ('failed', 'Failed'),
    ]

    uuid = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    cafe = models.ForeignKey(Cafe, on_delete=models.CASCADE, related_name='orders', null=True, blank=True)
    table_number = models.CharField(max_length=10, blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    payment_method = models.CharField(max_length=20, choices=PAYMENT_CHOICES, default='pay_at_counter')
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default='pending')
    transaction_reference = models.CharField(max_length=100, blank=True, null=True, unique=True)
    total_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    objects = CafewiseManager()

    def __str__(self):
        return f"Order #{self.id} - {self.table_number}"

class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name='items', on_delete=models.CASCADE)
    item = models.ForeignKey(Item, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField(default=1)
    price = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.quantity}x {self.item.name} in Order #{self.order.id}"


# ==========================================
# 2. CARAMBOLE (BILLIARDS) SYSTEM
# ==========================================
class CaramboleTable(models.Model):
    uuid = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    cafe = models.ForeignKey(Cafe, on_delete=models.CASCADE, related_name='carambole_tables')
    code = models.CharField(max_length=20)
    name = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = CafewiseManager()

    class Meta:
        ordering = ['code']
        constraints = [
            models.UniqueConstraint(fields=['cafe', 'code'], name='unique_carambole_code_per_cafe'),
        ]

    def __str__(self):
        return f"{self.code} ({self.cafe.name})"

    def get_active_session(self, at_time=None):
        """Returns the player currently at the table."""
        at_time = at_time or timezone.now()
        # Checks for active status within the time range
        return self.session_orders.filter(
            status='active',
            start_time__lte=at_time,
            end_time__gt=at_time,
        ).order_by('start_time').first()


class CaramboleSessionOrder(models.Model):
    STATUS_CHOICES = [
        ('queued', 'Queued'),
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]

    uuid = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    table = models.ForeignKey(CaramboleTable, on_delete=models.CASCADE, related_name='session_orders')
    customer_name = models.CharField(max_length=100) # Required for Identity tracking
    duration_minutes = models.PositiveIntegerField(default=60)
    extended_minutes = models.PositiveIntegerField(default=0)
    queue_position = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='queued')
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    ready_notified_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['start_time', 'created_at']

    def __str__(self):
        return f"{self.table.code} - {self.customer_name} ({self.status})"


class CaramboleRate(models.Model):
    """Stores the pricing packages (e.g. 60 mins, 120 mins)."""
    cafe = models.ForeignKey(Cafe, on_delete=models.CASCADE, related_name='carambole_rates')
    duration_minutes = models.PositiveIntegerField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = CafewiseManager()

    class Meta:
        ordering = ['duration_minutes']
        constraints = [
            models.UniqueConstraint(fields=['cafe', 'duration_minutes'], name='unique_carambole_rate_per_cafe'),
        ]

    def __str__(self):
        return f"{self.cafe.name} - {self.duration_minutes} min ({self.price})"