from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Cafe, StaffProfile, Feedback, Review

import re

def sanitize_input(value):
    if value and isinstance(value, str):
        return re.sub('<[^<]+?>', '', value.strip())
    return value

class CafeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cafe
        fields = '__all__'

class StaffProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffProfile
        fields = ['role', 'cafe']

class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = '__all__'
        read_only_fields = ['created_at']

class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = '__all__'
        read_only_fields = ['created_at', 'is_approved']

class UserSerializer(serializers.ModelSerializer):
    role = serializers.CharField(source='staff_profile.role', read_only=True)
    cafe_id = serializers.IntegerField(source='staff_profile.cafe.id', read_only=True)
    cafe_name = serializers.CharField(source='staff_profile.cafe.name', read_only=True)
    
    # Writeable fields
    cafe = serializers.PrimaryKeyRelatedField(
        queryset=Cafe.objects.all(), 
        source='staff_profile.cafe',
        write_only=True,
        required=False
    )
    role_input = serializers.ChoiceField(
        choices=StaffProfile.ROLE_CHOICES, 
        source='staff_profile.role',
        write_only=True,
        required=False
    )
    phone_number = serializers.CharField(source='staff_profile.phone_number', required=False, allow_null=True, allow_blank=True)
    
    # Password Change Fields
    current_password = serializers.CharField(write_only=True, required=False)
    confirm_password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'password', 'email', 'first_name', 'last_name', 
            'role', 'cafe_id', 'cafe_name', 'cafe', 'role_input', 'phone_number',
            'current_password', 'confirm_password'
        ]
        extra_kwargs = {
            'password': {'write_only': True, 'required': False},
        }

    def validate(self, data):
        new_password = data.get('password')
        confirm_password = data.get('confirm_password')
        current_password = data.get('current_password')

        # Only validate password change if a new password is provided
        if new_password:
            if not current_password:
                raise serializers.ValidationError({"current_password": "Current password is required to set a new password."})
            
            # self.instance is available during update
            if self.instance and not self.instance.check_password(current_password):
                raise serializers.ValidationError({"current_password": "Incorrect current password."})
            
            if new_password != confirm_password:
                raise serializers.ValidationError({"confirm_password": "New passwords do not match."})
        
        return data

    def create(self, validated_data):
        validated_data.pop('current_password', None)
        validated_data.pop('confirm_password', None)
        profile_data = validated_data.pop('staff_profile', {})
        password = validated_data.pop('password', None)
        user = User.objects.create(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        
        # Ensure cafe exists or use first one for now if not provided
        if 'cafe' not in profile_data:
            cafe = Cafe.objects.first()
            if not cafe:
                cafe = Cafe.objects.create(name="Default Cafe")
            profile_data['cafe'] = cafe
            
        StaffProfile.objects.create(user=user, **profile_data)
        return user

    def update(self, instance, validated_data):
        # Remove custom password fields before generic update
        validated_data.pop('current_password', None)
        validated_data.pop('confirm_password', None)
        
        profile_data = validated_data.pop('staff_profile', None)
        password = validated_data.pop('password', None)
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        
        if password:
            instance.set_password(password)
        instance.save()

        if profile_data:
            profile, created = StaffProfile.objects.get_or_create(user=instance)
            
            # Privilege Escalation Protection: Only ADMINs can change roles or cafes
            request = self.context.get('request')
            is_admin = request and request.user.is_authenticated and \
                       hasattr(request.user, 'staff_profile') and \
                       request.user.staff_profile.role == 'ADMIN'
            
            if is_admin:
                if 'role' in profile_data:
                    profile.role = profile_data['role']
                if 'cafe' in profile_data:
                    profile.cafe = profile_data['cafe']
            
            if 'phone_number' in profile_data:
                profile.phone_number = sanitize_input(profile_data['phone_number'])
            profile.save()
            
        return instance
