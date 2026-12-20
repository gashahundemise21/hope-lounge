from datetime import timedelta

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from core.models import Cafe
from orders.models import CaramboleSessionOrder, CaramboleTable, Order
from orders.services import CaramboleQueueService


class OrderModelTests(TestCase):
    def setUp(self):
        self.cafe = Cafe.objects.create(name='Hope Lounge')

    def test_order_creation_defaults(self):
        order = Order.objects.create(cafe=self.cafe, table_number='T1', total_price=50.00)
        self.assertEqual(order.table_number, 'T1')
        self.assertEqual(float(order.total_price), 50.00)
        self.assertEqual(order.status, 'pending')
        self.assertTrue(str(order).startswith('Order #'))


class CaramboleQueueServiceTests(TestCase):
    def setUp(self):
        self.cafe = Cafe.objects.create(name='Hope Lounge')
        self.table = CaramboleTable.objects.create(cafe=self.cafe, code='C1', name='Carambole 1')

    def test_create_active_session_when_table_free(self):
        order = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Abel',
        )

        self.assertEqual(order.status, 'active')
        self.assertEqual(order.queue_position, 0)
        self.assertEqual(order.duration_minutes, 60)
        self.assertGreater(order.end_time, order.start_time)

    def test_reject_new_order_outside_10_minute_window(self):
        now = timezone.now()
        CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Current',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=10),
            end_time=now + timedelta(minutes=30),
        )

        with self.assertRaises(ValidationError):
            CaramboleQueueService.create_order(
                table=self.table,
                duration_minutes=60,
                customer_name='Waiting',
            )

    def test_reject_create_order_without_customer_name(self):
        with self.assertRaises(ValidationError):
            CaramboleQueueService.create_order(
                table=self.table,
                duration_minutes=60,
                customer_name='   ',
            )

    def test_queue_order_within_10_minute_window(self):
        now = timezone.now()
        active = CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Current',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=50),
            end_time=now + timedelta(minutes=5),
        )

        queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Next',
        )

        self.assertEqual(queued.status, 'queued')
        self.assertEqual(queued.start_time, active.end_time)
        self.assertEqual(queued.queue_position, 1)

    def test_extend_session_shifts_following_queue(self):
        now = timezone.now()
        active = CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Current',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=50),
            end_time=now + timedelta(minutes=5),
        )
        first_queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='First Queue',
        )
        second_queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Second Queue',
        )

        first_start = first_queued.start_time
        second_start = second_queued.start_time

        CaramboleQueueService.extend_session(first_queued, additional_minutes=20)

        first_queued.refresh_from_db()
        second_queued.refresh_from_db()
        active.refresh_from_db()

        self.assertEqual(first_queued.duration_minutes, 80)
        self.assertEqual(first_queued.extended_minutes, 20)
        self.assertEqual(first_queued.start_time, first_start)
        self.assertEqual(second_queued.start_time, second_start + timedelta(minutes=20))
        self.assertEqual(active.status, 'active')

    def test_complete_session_promotes_next_customer(self):
        now = timezone.now()
        active = CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Current',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=55),
            end_time=now + timedelta(minutes=3),
        )
        queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Next Customer',
        )

        next_order = CaramboleQueueService.complete_active_session(self.table)

        active.refresh_from_db()
        queued.refresh_from_db()

        self.assertEqual(active.status, 'completed')
        self.assertIsNotNone(next_order)
        self.assertEqual(next_order.pk, queued.pk)
        self.assertEqual(queued.status, 'active')
        self.assertIsNotNone(queued.ready_notified_at)
        self.assertEqual(queued.queue_position, 0)

    def test_cancel_queued_session_shifts_following_sessions(self):
        now = timezone.now()
        CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Current',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=55),
            end_time=now + timedelta(minutes=5),
        )
        first_queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Queue One',
        )
        second_queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Queue Two',
        )
        original_second_start = second_queued.start_time

        CaramboleQueueService.cancel_order(first_queued)

        first_queued.refresh_from_db()
        second_queued.refresh_from_db()

        self.assertEqual(first_queued.status, 'cancelled')
        self.assertEqual(second_queued.start_time, original_second_start - timedelta(minutes=60))
        self.assertEqual(second_queued.queue_position, 1)

    def test_cancel_active_session_promotes_next_customer(self):
        now = timezone.now()
        active = CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Current',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=55),
            end_time=now + timedelta(minutes=5),
        )
        queued = CaramboleQueueService.create_order(
            table=self.table,
            duration_minutes=60,
            customer_name='Next Customer',
        )

        promoted = CaramboleQueueService.cancel_order(active)

        active.refresh_from_db()
        queued.refresh_from_db()

        self.assertEqual(active.status, 'cancelled')
        self.assertIsNotNone(promoted)
        self.assertEqual(promoted.pk, queued.pk)
        self.assertEqual(queued.status, 'active')
        self.assertEqual(queued.queue_position, 0)


class CaramboleSessionApiTests(APITestCase):
    def setUp(self):
        self.cafe = Cafe.objects.create(name='Hope Lounge')
        self.table = CaramboleTable.objects.create(cafe=self.cafe, code='C2', name='Carambole 2')

    def test_create_session_api(self):
        response = self.client.post(
            reverse('carambole-session-list'),
            {
                'table': self.table.id,
                'customer_name': 'API Customer',
                'duration_minutes': 60,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['status'], 'active')

    def test_queue_window_enforced_on_api(self):
        now = timezone.now()
        CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Existing',
            duration_minutes=60,
            status='active',
            start_time=now - timedelta(minutes=10),
            end_time=now + timedelta(minutes=25),
        )

        response = self.client.post(
            reverse('carambole-session-list'),
            {
                'table': self.table.id,
                'customer_name': 'Too Early',
                'duration_minutes': 60,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('10 minutes', response.data['error'])

    def test_reject_blank_customer_name_on_api(self):
        response = self.client.post(
            reverse('carambole-session-list'),
            {
                'table': self.table.id,
                'customer_name': '   ',
                'duration_minutes': 60,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('customer_name', response.data)

    def test_ready_notification_endpoint(self):
        now = timezone.now()
        CaramboleSessionOrder.objects.create(
            table=self.table,
            customer_name='Waiting',
            duration_minutes=60,
            status='queued',
            start_time=now - timedelta(minutes=1),
            end_time=now + timedelta(minutes=59),
        )

        response = self.client.get(
            reverse('carambole-table-ready-notification', kwargs={'uuid': self.table.uuid})
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['ready'])


class FoodOrderApiTests(APITestCase):
    def setUp(self):
        from decimal import Decimal
        from django.contrib.auth.models import User
        from core.models import StaffProfile
        from menu.models import Category, Item

        self.cafe = Cafe.objects.create(name='Hope Lounge')
        category = Category.objects.create(cafe=self.cafe, name='Coffee')
        self.macchiato = Item.objects.create(cafe=self.cafe, category=category, name='Macchiato', price=Decimal('60'))
        self.hidden = Item.objects.create(
            cafe=self.cafe, category=category, name='Off menu', price=Decimal('10'), is_available=False
        )
        self.staff = User.objects.create_user('waiter', password='a-long-test-password-4')
        StaffProfile.objects.create(user=self.staff, cafe=self.cafe, role='STAFF')

    def place(self, items):
        return self.client.post(
            reverse('order-list'), {'table_number': '4', 'items': items}, format='json'
        )

    def test_guest_places_order_with_server_side_prices(self):
        response = self.place([{'id': self.macchiato.id, 'quantity': 2}])
        self.assertEqual(response.status_code, 201)
        self.assertEqual(float(response.data['total_price']), 120.0)
        self.assertNotIn('checkout_url', response.data)  # Chapa isn't configured in tests

        # The guest can follow the order by its UUID.
        detail = self.client.get(reverse('order-detail', kwargs={'uuid': response.data['uuid']}))
        self.assertEqual(detail.status_code, 200)

    def test_rejects_empty_negative_and_unavailable_items(self):
        self.assertEqual(self.place([]).status_code, 400)
        self.assertEqual(self.place([{'id': self.macchiato.id, 'quantity': -3}]).status_code, 400)
        self.assertEqual(self.place([{'id': self.hidden.id, 'quantity': 1}]).status_code, 400)
        self.assertEqual(self.place([{'id': 'abc'}]).status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

    def test_rejects_more_than_twenty_items(self):
        response = self.place([{'id': self.macchiato.id, 'quantity': 21}])
        self.assertEqual(response.status_code, 400)

    def test_staff_moves_order_through_the_board(self):
        uuid = self.place([{'id': self.macchiato.id, 'quantity': 1}]).data['uuid']
        url = reverse('order-set-status', kwargs={'uuid': uuid})

        self.assertIn(self.client.post(url, {'status': 'ready'}, format='json').status_code, (401, 403))

        self.client.force_login(self.staff)
        self.assertEqual(self.client.get(reverse('order-list')).data[0]['uuid'], uuid)
        response = self.client.post(url, {'status': 'ready'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], 'ready')
        self.assertEqual(self.client.post(url, {'status': 'bogus'}, format='json').status_code, 400)
