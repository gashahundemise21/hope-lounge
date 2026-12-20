from decimal import Decimal

from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase

from core.models import Cafe
from menu.models import Category, Item


class MenuModelTests(TestCase):
    def setUp(self):
        self.cafe = Cafe.objects.create(name="Hope Lounge")

    def test_category_creation(self):
        category = Category.objects.create(cafe=self.cafe, name="Coffee")
        self.assertEqual(category.cafe, self.cafe)
        self.assertEqual(str(category), "Coffee (Hope Lounge)")

    def test_item_defaults_to_available(self):
        category = Category.objects.create(cafe=self.cafe, name="Coffee")
        item = Item.objects.create(cafe=self.cafe, category=category, name="Espresso", price=Decimal("3.50"))
        self.assertTrue(item.is_available)
        self.assertEqual(str(item), "Espresso")


class PublicMenuApiTests(APITestCase):
    def setUp(self):
        cafe = Cafe.objects.create(name="Hope Lounge")
        self.category = Category.objects.create(cafe=cafe, name="Coffee")
        Item.objects.create(cafe=cafe, category=self.category, name="Macchiato", price=Decimal("60"))

    def test_guests_can_read_the_menu(self):
        response = self.client.get(reverse('category-list'))
        self.assertEqual(response.status_code, 200)
        response = self.client.get(reverse('item-list'))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['name'], "Macchiato")

    def test_guests_cannot_change_the_menu(self):
        response = self.client.post(reverse('category-list'), {'name': 'Hacked'}, format='json')
        self.assertIn(response.status_code, (401, 403))
