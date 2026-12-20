from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from core.models import Cafe, StaffProfile
from menu.models import Category, Item


class LoginRoleTests(APITestCase):
    def test_superuser_gets_admin_role_on_first_login(self):
        User.objects.create_superuser('owner', password='a-long-test-password-1')
        response = self.client.post(
            reverse('login'), {'username': 'owner', 'password': 'a-long-test-password-1'}, format='json'
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['role'], 'ADMIN')

    def test_regular_user_without_profile_gets_staff_role(self):
        User.objects.create_user('waiter', password='a-long-test-password-2')
        response = self.client.post(
            reverse('login'), {'username': 'waiter', 'password': 'a-long-test-password-2'}, format='json'
        )
        self.assertEqual(response.data['role'], 'STAFF')

    def test_logout_ends_the_session(self):
        user = User.objects.create_user('waiter', password='a-long-test-password-2')
        self.client.force_login(user)
        self.client.post(reverse('logout'))
        self.assertFalse(self.client.get(reverse('me')).data['authenticated'])


@override_settings(DEMO_MODE=True, DEMO_LOGIN=True, DEMO_USERNAME='demo')
class DemoModeTests(APITestCase):
    def setUp(self):
        call_command('seed_demo', verbosity=0)
        self.item = Item.objects.first()

    def test_seed_creates_passwordless_demo_admin(self):
        demo = User.objects.get(username='demo')
        self.assertFalse(demo.has_usable_password())
        self.assertEqual(demo.staff_profile.role, 'ADMIN')

    def test_demo_login_signs_in(self):
        response = self.client.post(reverse('demo-login'))
        self.assertEqual(response.status_code, 200)
        me = self.client.get(reverse('me')).data
        self.assertTrue(me['authenticated'])
        self.assertTrue(me['is_demo_user'])

    def test_demo_can_toggle_availability(self):
        self.client.post(reverse('demo-login'))
        url = reverse('item-detail', args=[self.item.id])
        response = self.client.patch(url, {'is_available': False}, format='json')
        self.assertEqual(response.status_code, 200)

    def test_demo_cannot_rename_menu_items(self):
        self.client.post(reverse('demo-login'))
        url = reverse('item-detail', args=[self.item.id])
        response = self.client.patch(url, {'name': 'Defaced'}, format='json')
        self.assertEqual(response.status_code, 403)
        self.item.refresh_from_db()
        self.assertNotEqual(self.item.name, 'Defaced')

    def test_demo_cannot_create_staff_or_change_profile(self):
        self.client.post(reverse('demo-login'))
        response = self.client.post(reverse('staff-list'), {'username': 'intruder'}, format='json')
        self.assertEqual(response.status_code, 403)
        response = self.client.patch(reverse('me'), {'first_name': 'X'}, format='json')
        self.assertEqual(response.status_code, 403)

    def test_seed_is_idempotent_and_reset_restores_menu(self):
        Item.objects.filter(pk=self.item.pk).update(name='Changed')
        call_command('seed_demo', reset=True, verbosity=0)
        self.assertFalse(Item.objects.filter(name='Changed').exists())
        self.assertEqual(User.objects.filter(username='demo').count(), 1)


@override_settings(DEMO_MODE=True, DEMO_LOGIN=False, DEMO_USERNAME='demo')
class DemoLoginOffTests(APITestCase):
    def test_demo_login_is_unavailable_and_not_advertised(self):
        call_command('seed_demo', verbosity=0)
        self.assertEqual(self.client.post(reverse('demo-login')).status_code, 404)
        me = self.client.get(reverse('me')).data
        self.assertTrue(me['demo_mode'])
        self.assertFalse(me['demo_login'])
        self.assertFalse(me['authenticated'])


@override_settings(DEMO_MODE=False, DEMO_LOGIN=False)
class DemoModeOffTests(APITestCase):
    def test_demo_login_is_unavailable(self):
        self.assertEqual(self.client.post(reverse('demo-login')).status_code, 404)

    def test_real_admin_is_not_restricted(self):
        cafe = Cafe.objects.create(name='Hope Lounge')
        category = Category.objects.create(cafe=cafe, name='Coffee')
        item = Item.objects.create(cafe=cafe, category=category, name='Macchiato', price=Decimal('60'))
        admin = User.objects.create_user('demo', password='a-long-test-password-3')
        StaffProfile.objects.create(user=admin, cafe=cafe, role='ADMIN')
        self.client.force_login(admin)
        response = self.client.patch(reverse('item-detail', args=[item.id]), {'name': 'Macchiato Doppio'}, format='json')
        self.assertEqual(response.status_code, 200)
