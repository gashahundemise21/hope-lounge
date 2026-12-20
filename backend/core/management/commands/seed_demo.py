import random
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from core.models import Cafe, Feedback, Review, StaffProfile
from menu.models import Category, Item
from orders.models import CaramboleRate, CaramboleSessionOrder, CaramboleTable, Order, OrderItem

# (english, amharic, afaan oromoo, description, [(item, price, description), ...])
MENU = [
    ("Coffee & Tea", "ቡና እና ሻይ", "Buna fi Shaayii", "Freshly roasted Ethiopian coffee and hot drinks.", [
        ("Traditional Buna (Jebena)", 50, "Coffee brewed in a clay jebena, served with popcorn."),
        ("Macchiato", 60, "Espresso marked with steamed milk, the Addis way."),
        ("Cappuccino", 90, "Double espresso with velvety milk foam."),
        ("Spris", 70, "Half coffee, half tea, layered in one glass."),
        ("Spiced Tea (Shai)", 30, "Black tea with cinnamon, cloves and cardamom."),
    ]),
    ("Fresh Juices", "ጁስ", "Cuunfaa Fuduraa", "Pressed to order from seasonal fruit.", [
        ("Avocado Juice", 150, "Thick, creamy avocado with a squeeze of lime."),
        ("Mango Juice", 140, "Ripe mango blended smooth."),
        ("Layered Spris Juice", 170, "Avocado, mango and papaya in bright layers."),
        ("Papaya Juice", 130, "Light and sweet papaya with lime."),
    ]),
    ("Breakfast", "ቁርስ", "Ciree", "Served all morning, every day.", [
        ("Chechebsa", 220, "Shredded flatbread with spiced butter and berbere, served with honey."),
        ("Ful Medames", 180, "Slow-cooked fava beans with tomato, onion, egg and fresh bread."),
        ("Enkulal Firfir", 160, "Scrambled eggs with tomato, onion and green pepper."),
        ("Fetira with Honey", 200, "Flaky pan-fried pastry with egg and honey."),
    ]),
    ("Mains", "ዋና ምግቦች", "Nyaata Ijoo", "Hearty plates for lunch and dinner.", [
        ("Special Tibs", 450, "Sautéed beef with rosemary, onion and jalapeño, on injera."),
        ("Shiro Tegabino", 220, "Bubbling chickpea stew in a clay pot with injera."),
        ("Beyaynetu (Fasting Platter)", 300, "A colourful platter of lentils, greens and vegetables on injera."),
        ("Hope Burger", 380, "Grilled beef patty, cheese, salad and house sauce with fries."),
        ("Club Sandwich", 320, "Chicken, egg and fresh vegetables, toasted, with fries."),
    ]),
    ("Desserts", "ጣፋጮች", "Mi'aawaa", "Something sweet to finish.", [
        ("Black Forest Cake", 120, "Chocolate sponge, cream and cherries."),
        ("Fruit Salad", 150, "Seasonal fruit with a drizzle of honey."),
        ("Chocolate Brownie", 110, "Warm, fudgy and rich."),
    ]),
]

CARAMBOLE_RATES = [(60, 100), (90, 140), (120, 180), (150, 220)]
TABLES = [("C1", "Carambole 1"), ("C2", "Carambole 2"), ("C3", "Carambole 3")]


class Command(BaseCommand):
    help = "Seed the demo cafe: menu, carambole tables, sample orders and the demo account."

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset', action='store_true',
            help="Delete the demo cafe's menu, orders and sessions first (used on each demo deploy).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        rng = random.Random(2026)
        now = timezone.now()
        cafe = Cafe.objects.order_by('id').first() or Cafe.objects.create(name="Hope Lounge")
        if not cafe.location:
            cafe.location = "Sheger City, Oromia"
            cafe.save(update_fields=['location'])

        if options['reset']:
            self._reset(cafe)

        items = self._seed_menu(cafe)
        self._seed_demo_user(cafe)
        self._seed_carambole(cafe, now)
        if not Order.objects.filter(cafe=cafe).exists():
            self._seed_orders(cafe, items, now, rng)

        self.stdout.write(self.style.SUCCESS(
            f"Demo ready: {Category.objects.filter(cafe=cafe).count()} categories, "
            f"{len(items)} items, {Order.objects.filter(cafe=cafe).count()} orders."
        ))

    def _reset(self, cafe):
        Order.objects.filter(cafe=cafe).delete()
        CaramboleSessionOrder.objects.filter(table__cafe=cafe).delete()
        Item.objects.filter(cafe=cafe).delete()
        Category.objects.filter(cafe=cafe).delete()
        # Reviews and feedback are open to the public; clear them so the demo stays tidy.
        Review.objects.all().delete()
        Feedback.objects.all().delete()
        self.stdout.write("Demo data reset.")

    def _seed_menu(self, cafe):
        items = []
        for name, name_am, name_om, description, entries in MENU:
            category, _ = Category.objects.update_or_create(
                cafe=cafe, name=name,
                defaults={'name_am': name_am, 'name_om': name_om, 'description': description},
            )
            for item_name, price, item_description in entries:
                item, _ = Item.objects.get_or_create(
                    cafe=cafe, category=category, name=item_name,
                    defaults={'price': Decimal(price), 'description': item_description, 'is_available': True},
                )
                items.append(item)
        return items

    def _seed_demo_user(self, cafe):
        User = get_user_model()
        user, created = User.objects.get_or_create(
            username=settings.DEMO_USERNAME,
            defaults={'first_name': 'Demo', 'last_name': 'Manager'},
        )
        if created or user.has_usable_password():
            # Nobody can sign in to the demo account with a password, only via "Try the demo".
            user.set_unusable_password()
            user.save()
        StaffProfile.objects.update_or_create(user=user, defaults={'cafe': cafe, 'role': 'ADMIN'})

    def _seed_carambole(self, cafe, now):
        for minutes, price in CARAMBOLE_RATES:
            CaramboleRate.objects.update_or_create(
                cafe=cafe, duration_minutes=minutes, defaults={'price': Decimal(price), 'is_active': True},
            )
        tables = {}
        for code, name in TABLES:
            tables[code], _ = CaramboleTable.objects.get_or_create(cafe=cafe, code=code, defaults={'name': name})

        if CaramboleSessionOrder.objects.filter(table__cafe=cafe, status__in=['active', 'queued']).exists():
            return

        def session(table, name, start, minutes, status, position=0):
            CaramboleSessionOrder.objects.create(
                table=table, customer_name=name, duration_minutes=minutes, status=status,
                start_time=start, end_time=start + timedelta(minutes=minutes), queue_position=position,
            )

        # C1: mid-game with someone waiting. C2: about to finish, so the queue is open. C3: free.
        c1_start = now - timedelta(minutes=22)
        session(tables['C1'], "Abel", c1_start, 60, 'active')
        session(tables['C1'], "Hana", c1_start + timedelta(minutes=60), 90, 'queued', position=1)
        session(tables['C2'], "Dawit", now - timedelta(minutes=53), 60, 'active')

    def _seed_orders(self, cafe, items, now, rng):
        """Two weeks of history for the dashboard, plus a few live orders today."""
        payment_methods = ['pay_at_counter'] * 4 + ['telebirr', 'cbe_birr']

        def make_order(created_at, status):
            order = Order.objects.create(
                cafe=cafe,
                table_number=str(rng.randint(1, 12)),
                status=status,
                payment_method=rng.choice(payment_methods),
                payment_status='success' if status == 'completed' else 'pending',
            )
            picks = rng.sample(items, rng.randint(1, 3))
            lines = [OrderItem(order=order, item=item, quantity=rng.randint(1, 2), price=item.price) for item in picks]
            OrderItem.objects.bulk_create(lines)
            total = sum(line.price * line.quantity for line in lines)
            # created_at is auto_now_add, so backdate it with an update.
            Order.objects.filter(pk=order.pk).update(total_price=total, created_at=created_at, updated_at=created_at)

        for days_ago in range(14, 0, -1):
            for _ in range(rng.randint(3, 7)):
                created = now - timedelta(days=days_ago, hours=rng.randint(0, 10), minutes=rng.randint(0, 59))
                make_order(created, rng.choice(['completed'] * 9 + ['cancelled']))

        for minutes_ago, status in [(2, 'pending'), (6, 'pending'), (11, 'confirmed'), (18, 'ready'), (40, 'completed')]:
            make_order(now - timedelta(minutes=minutes_ago), status)
