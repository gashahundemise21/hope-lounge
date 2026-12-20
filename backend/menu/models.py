from django.db import models
from django.utils.translation import gettext_lazy as _
from core.models import Cafe, CafewiseManager

class Category(models.Model):
    cafe = models.ForeignKey(Cafe, on_delete=models.CASCADE, related_name='categories', null=True, blank=True)
    name = models.CharField(max_length=100)
    name_am = models.CharField(max_length=100, blank=True, null=True)
    name_om = models.CharField(max_length=100, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    description_am = models.TextField(blank=True, null=True)
    description_om = models.TextField(blank=True, null=True)
    image = models.ImageField(upload_to='category_images/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    objects = CafewiseManager()

    class Meta:
        verbose_name_plural = 'Categories'

    def __str__(self):
        return f"{self.name} ({self.cafe.name if self.cafe else 'No Cafe'})"

class Item(models.Model):
    category = models.ForeignKey(Category, related_name='items', on_delete=models.CASCADE)
    cafe = models.ForeignKey(Cafe, on_delete=models.CASCADE, related_name='items', null=True, blank=True)
    name = models.CharField(max_length=200)
    name_am = models.CharField(max_length=200, blank=True, null=True)
    name_om = models.CharField(max_length=200, blank=True, null=True)
    description = models.TextField(blank=True)
    description_am = models.TextField(blank=True, null=True)
    description_om = models.TextField(blank=True, null=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    image = models.ImageField(upload_to='menu_images/', blank=True, null=True)
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    objects = CafewiseManager()

    def __str__(self):
        return self.name
