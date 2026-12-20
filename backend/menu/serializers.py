from rest_framework import serializers
import logging
from .models import Category, Item

import re

def sanitize_input(value):
    if value and isinstance(value, str):
        # Strip HTML tags
        return re.sub('<[^<]+?>', '', value.strip())
    return value

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

    def validate_name(self, value):
        return sanitize_input(value)

class ItemSerializer(serializers.ModelSerializer):
    category_name = serializers.ReadOnlyField(source='category.name')
    
    class Meta:
        model = Item
        fields = '__all__'

    def validate_name(self, value):
        return sanitize_input(value)

    def validate_description(self, value):
        return sanitize_input(value)
