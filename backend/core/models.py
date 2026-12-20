from django.db import models
from django.contrib.auth.models import User

class CafewiseManager(models.Manager):
    """
    A manager that ensures data is isolated by Cafe by default
    when a cafe context is provided.
    """
    def for_cafe(self, cafe):
        return self.get_queryset().filter(cafe=cafe)

class Cafe(models.Model):
    name = models.CharField(max_length=100)
    location = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class StaffProfile(models.Model):
    ROLE_CHOICES = [
        ('ADMIN', 'Admin'),
        ('KITCHEN', 'Kitchen'),
        ('STAFF', 'Staff'),
    ]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='staff_profile')
    cafe = models.ForeignKey(Cafe, on_delete=models.CASCADE, related_name='staff')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='ADMIN')
    phone_number = models.CharField(max_length=20, blank=True, null=True)

    def __str__(self):
        return f"{self.user.username} - {self.role} ({self.cafe.name})"

class Feedback(models.Model):
    rating = models.IntegerField()
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Feedback ({self.rating}/5) - {self.created_at.strftime('%Y-%m-%d')}"

class Review(models.Model):
    name = models.CharField(max_length=100)
    rating = models.IntegerField()
    text = models.TextField()
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Review by {self.name} ({self.rating}/5)"
