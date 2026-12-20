from django.contrib import admin

from .models import CaramboleRate, CaramboleSessionOrder, CaramboleTable, Order, OrderItem


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'uuid', 'cafe', 'table_number', 'status', 'payment_status', 'created_at')
    list_filter = ('status', 'payment_status', 'payment_method', 'cafe')
    search_fields = ('table_number', 'transaction_reference', 'uuid')


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'order', 'item', 'quantity', 'price')
    list_filter = ('item__cafe',)


@admin.register(CaramboleTable)
class CaramboleTableAdmin(admin.ModelAdmin):
    list_display = ('id', 'uuid', 'code', 'name', 'cafe', 'is_active')
    list_filter = ('cafe', 'is_active')
    search_fields = ('code', 'name', 'uuid')


@admin.register(CaramboleSessionOrder)
class CaramboleSessionOrderAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'uuid',
        'table',
        'customer_name',
        'status',
        'queue_position',
        'start_time',
        'end_time',
    )
    list_filter = ('status', 'table__cafe', 'table')
    search_fields = ('customer_name', 'uuid', 'table__code')


@admin.register(CaramboleRate)
class CaramboleRateAdmin(admin.ModelAdmin):
    list_display = ('id', 'cafe', 'duration_minutes', 'price', 'is_active')
    list_filter = ('cafe', 'is_active')
    search_fields = ('cafe__name',)
