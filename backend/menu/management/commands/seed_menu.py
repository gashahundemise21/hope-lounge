from django.core.management.base import BaseCommand
from core.models import Cafe
from menu.models import Category, Item
import random

class Command(BaseCommand):
    help = 'Seeds the database with 5 categories and 5 items each'

    def handle(self, *args, **kwargs):
        self.stdout.write("Seeding menu data...")

        # 1. Ensure Cafe exists
        cafe = Cafe.objects.first()
        if not cafe:
            cafe = Cafe.objects.create(name="Hope Lounge", location="Default Location")
            self.stdout.write(self.style.SUCCESS(f"Created default cafe: {cafe.name}"))
        else:
            self.stdout.write(f"Using existing cafe: {cafe.name}")

        # 2. Define Categories and Items
        menu_data = {
            'Hot Drinks': [
                {'name': 'Cappuccino', 'price': 3.50, 'desc': 'Rich espresso with steamed milk foam'},
                {'name': 'Latte', 'price': 4.00, 'desc': 'Smooth espresso with steamed milk'},
                {'name': 'Espresso', 'price': 2.50, 'desc': 'Strong and bold coffee shot'},
                {'name': 'Americano', 'price': 3.00, 'desc': 'Espresso diluted with hot water'},
                {'name': 'Mocha', 'price': 4.50, 'desc': 'Espresso with chocolate and steamed milk'}
            ],
            'Cold Drinks': [
                {'name': 'Iced Coffee', 'price': 3.50, 'desc': 'Chilled coffee served over ice'},
                {'name': 'Lemonade', 'price': 3.00, 'desc': 'Freshly squeezed lemon juice with sugar'},
                {'name': 'Iced Tea', 'price': 2.50, 'desc': 'Refreshing cold tea with lemon'},
                {'name': 'Smoothie', 'price': 5.00, 'desc': 'Fruit blend with yogurt'},
                {'name': 'Milkshake', 'price': 4.50, 'desc': 'Creamy milk and ice cream blend'}
            ],
            'Bakery': [
                {'name': 'Croissant', 'price': 2.50, 'desc': 'Buttery andaky French pastry'},
                {'name': 'Muffin', 'price': 2.00, 'desc': 'Blueberry or chocolate chip muffin'},
                {'name': 'Bagel', 'price': 1.50, 'desc': 'Toasted bagel with cream cheese'},
                {'name': 'Donut', 'price': 1.50, 'desc': 'Glazed or chocolate frosted donut'},
                {'name': 'Scone', 'price': 2.50, 'desc': 'Traditional English scone with jam'}
            ],
            'Main Course': [
                {'name': 'Burger', 'price': 8.50, 'desc': 'Beef patty with lettuce and tomato'},
                {'name': 'Pasta', 'price': 9.00, 'desc': 'Penne pasta with tomato basil sauce'},
                {'name': 'Sandwich', 'price': 6.50, 'desc': 'Turkey and swiss on whole wheat'},
                {'name': 'Salad', 'price': 7.00, 'desc': 'Fresh garden salad with vinaigrette'},
                {'name': 'Wrap', 'price': 7.50, 'desc': 'Chicken caesar wrap'}
            ],
            'Desserts': [
                {'name': 'Cheesecake', 'price': 4.50, 'desc': 'Classic NY style cheesecake'},
                {'name': 'Brownie', 'price': 3.00, 'desc': 'Rich chocolate fudge brownie'},
                {'name': 'Ice Cream', 'price': 2.50, 'desc': 'Scoop of vanilla or chocolate'},
                {'name': 'Tiramisu', 'price': 5.00, 'desc': 'Coffee flavored Italian dessert'},
                {'name': 'Cookie', 'price': 1.50, 'desc': 'Large chocolate chip cookie'}
            ]
        }

        # 3. Create Data
        for cat_name, items in menu_data.items():
            category, created = Category.objects.get_or_create(
                name=cat_name,
                cafe=cafe
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f"Created Category: {cat_name}"))
            else:
                self.stdout.write(f"Category {cat_name} already exists")

            for item_data in items:
                item, item_created = Item.objects.get_or_create(
                    name=item_data['name'],
                    category=category,
                    cafe=cafe,
                    defaults={
                        'price': item_data['price'],
                        'description': item_data['desc'],
                        'is_available': True
                    }
                )
                if item_created:
                    self.stdout.write(self.style.SUCCESS(f"  - Created Item: {item.name}"))
                else:
                    self.stdout.write(f"  - Item {item.name} already exists")

        self.stdout.write(self.style.SUCCESS("Successfully seeded menu data!"))
