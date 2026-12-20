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

# Each category and item is (english, amharic, afaan oromoo) for both the name and
# the description, so the whole menu reads naturally in all three languages.
MENU = [
    {
        'name': ("Coffee & Tea", "ቡና እና ሻይ", "Buna fi Shaayii"),
        'description': (
            "Freshly roasted Ethiopian coffee and hot drinks.",
            "አዲስ የተቆላ የኢትዮጵያ ቡና እና ትኩስ መጠጦች።",
            "Buna Itoophiyaa haaraa akaawame fi dhugaatii ho'aa.",
        ),
        'items': [
            (50, ("Jebena Buna", "የጀበና ቡና", "Buna Jabanaa"), (
                "Coffee brewed in a clay jebena, served with popcorn.",
                "በሸክላ ጀበና የተፈላ ቡና፣ ከፈንድሻ ጋር።",
                "Buna jabanaa supheetiin danfame, faandishaa waliin.",
            )),
            (60, ("Macchiato", "ማኪያቶ", "Makiyaatoo"), (
                "Espresso marked with steamed milk, the Ethiopian way.",
                "ኤስፕሬሶ ከእንፋሎት ወተት ጋር፣ በኢትዮጵያ ዘይቤ።",
                "Espresso aannan ho'aa waliin, akkaataa Itoophiyaatiin.",
            )),
            (70, ("Spris", "ስፕሪስ", "Ispiriis"), (
                "Half coffee, half tea, layered in one glass.",
                "ግማሽ ቡና ግማሽ ሻይ፣ በአንድ ብርጭቆ።",
                "Walakkaa buna, walakkaa shaayii, burcuqqoo tokko keessatti.",
            )),
            (30, ("Spiced Shai", "የቅመም ሻይ", "Shaayii Qimamaa"), (
                "Black tea with cinnamon, cloves and cardamom.",
                "ጥቁር ሻይ ከቀረፋ፣ ከቅርንፉድ እና ከኮረሪማ ጋር።",
                "Shaayii gurraacha qarafaa, qurunfulee fi kororimaa waliin.",
            )),
            (40, ("Ginger & Honey Tea", "የዝንጅብል ሻይ ከማር ጋር", "Shaayii Jinjibilaa fi Damma"), (
                "Fresh ginger steeped with lemon and local honey.",
                "ትኩስ ዝንጅብል ከሎሚ እና ከአገር ውስጥ ማር ጋር።",
                "Jinjibila haaraa loomii fi damma biyya keessaa waliin.",
            )),
        ],
    },
    {
        'name': ("Fresh Juices", "ትኩስ ጭማቂ", "Cuunfaa Fuduraa"),
        'description': (
            "Pressed to order from seasonal fruit.",
            "ከወቅታዊ ፍራፍሬ በትዕዛዝ የሚዘጋጅ።",
            "Fuduraa yeroo isaa irraa, akka ajajjaniin kan qophaa'u.",
        ),
        'items': [
            (150, ("Avocado Juice", "የአቮካዶ ጭማቂ", "Cuunfaa Avokaadoo"), (
                "Thick, creamy avocado with a squeeze of lime.",
                "ወፍራም እና ለስላሳ አቮካዶ ከሎሚ ጋር።",
                "Avokaadoo furdaa fi laafaa, loomii xiqqoo waliin.",
            )),
            (140, ("Mango Juice", "የማንጎ ጭማቂ", "Cuunfaa Maangoo"), (
                "Ripe mango blended smooth.",
                "ከበሰለ ማንጎ የተዘጋጀ ለስላሳ ጭማቂ።",
                "Maangoo bilchaataa irraa kan qophaa'e.",
            )),
            (170, ("Spris Juice", "ስፕሪስ ጭማቂ", "Cuunfaa Ispiriis"), (
                "Avocado, mango and papaya in bright layers.",
                "አቮካዶ፣ ማንጎ እና ፓፓያ በንብርብር።",
                "Avokaadoo, maangoo fi paappaayaa walirratti kan naqame.",
            )),
            (130, ("Papaya Juice", "የፓፓያ ጭማቂ", "Cuunfaa Paappaayaa"), (
                "Light, sweet papaya with lime.",
                "ቀላል እና ጣፋጭ ፓፓያ ከሎሚ ጋር።",
                "Paappaayaa mi'aawaa loomii waliin.",
            )),
            (120, ("Orange Juice", "የብርቱካን ጭማቂ", "Cuunfaa Burtukaanaa"), (
                "Freshly squeezed oranges, nothing added.",
                "ትኩስ የተጨመቀ ብርቱካን፣ ምንም ያልተጨመረበት።",
                "Burtukaana haaraa cuunfame, homtuu itti hin dabalamne.",
            )),
        ],
    },
    {
        'name': ("Breakfast", "ቁርስ", "Ciree"),
        'description': (
            "Served all morning, every day.",
            "በየቀኑ ጠዋቱን ሙሉ ይቀርባል።",
            "Guyyaa hundumaa ganama guutuu ni dhiyaata.",
        ),
        'items': [
            (220, ("Chechebsa", "ጨጨብሳ", "Caccabsaa"), (
                "Torn flatbread with spiced butter and berbere, served with honey.",
                "የተፈተፈተ ቂጣ በቅቤ እና በበርበሬ፣ ከማር ጋር።",
                "Bixxillee caccabsame dhadhaa fi barbaree waliin, damma waliin kan dhiyaatu.",
            )),
            (180, ("Ful", "ፉል", "Fuul"), (
                "Slow-cooked fava beans with tomato, onion, egg and fresh bread.",
                "በዝግታ የበሰለ ባቄላ ከቲማቲም፣ ከሽንኩርት፣ ከእንቁላል እና ከዳቦ ጋር።",
                "Baaqelaa suuta bilchaate timaatimii, qullubbii, hanqaaquu fi daabboo waliin.",
            )),
            (160, ("Enkulal Firfir", "እንቁላል ፍርፍር", "Firfirii Hanqaaquu"), (
                "Scrambled eggs with tomato, onion and green pepper.",
                "እንቁላል ከቲማቲም፣ ከሽንኩርት እና ከቃሪያ ጋር።",
                "Hanqaaquu timaatimii, qullubbii fi barbaree magariisaa waliin.",
            )),
            (200, ("Fetira", "ፈጢራ", "Fexiiraa"), (
                "Flaky pan-fried pastry with egg and honey.",
                "የተጠበሰ ስስ ሊጥ ከእንቁላል እና ከማር ጋር።",
                "Bixxillee qal'aa hanqaaquu fi damma waliin.",
            )),
            (150, ("Kinche", "ቅንጬ", "Qincee"), (
                "Cracked wheat cooked with spiced butter.",
                "የተከካ ስንዴ በንጥር ቅቤ የተሰራ።",
                "Qamadii caccabsame dhadhaa qimamaa waliin bilcheeffame.",
            )),
        ],
    },
    {
        'name': ("Main Dishes", "ዋና ምግቦች", "Nyaata Ijoo"),
        'description': (
            "Hearty Ethiopian plates for lunch and dinner, served with injera.",
            "ለምሳ እና ለእራት የሚሆኑ የኢትዮጵያ ምግቦች፣ ከእንጀራ ጋር።",
            "Nyaata Itoophiyaa laaqanaa fi irbaataaf, buddeena waliin.",
        ),
        'items': [
            (480, ("Doro Wat", "ዶሮ ወጥ", "Ittoo Lukkuu"), (
                "Chicken slow-cooked in berbere sauce with a boiled egg, on injera.",
                "በበርበሬ የተሰራ የዶሮ ወጥ ከእንቁላል ጋር፣ በእንጀራ።",
                "Ittoo lukkuu barbareedhaan qophaa'e, hanqaaquu waliin, buddeena irratti.",
            )),
            (520, ("Special Kitfo", "ልዩ ክትፎ", "Kitfoo Addaa"), (
                "Minced beef with mitmita and spiced butter, with fresh cheese and greens.",
                "የተከተፈ ሥጋ በሚጥሚጣ እና በቅቤ፣ ከአይብ እና ከጎመን ጋር።",
                "Foon tumame mixmixaa fi dhadhaa waliin, baaduu fi raafuu waliin.",
            )),
            (450, ("Special Tibs", "ልዩ ጥብስ", "Tibsii Addaa"), (
                "Beef sautéed with onion, rosemary and green pepper.",
                "በሽንኩርት፣ በሮዝመሪ እና በቃሪያ የተጠበሰ የበሬ ሥጋ።",
                "Foon sangaa qullubbii fi barbaree magariisaa waliin waadame.",
            )),
            (220, ("Shiro Tegabino", "ሽሮ ተጋቢኖ", "Shiroo Tegaabinoo"), (
                "Bubbling chickpea stew served in a clay pot with injera.",
                "በሸክላ ድስት የሚቀርብ የሽሮ ወጥ ከእንጀራ ጋር።",
                "Ittoo shumburaa okkotee supheetiin dhiyaatu, buddeena waliin.",
            )),
            (300, ("Beyaynetu", "በያይነቱ", "Bayyaynatuu"), (
                "A colourful fasting platter of lentils, greens and vegetables on injera.",
                "ምስር፣ ጎመን እና አትክልቶች በአንድ ሳህን፣ በእንጀራ ላይ።",
                "Nyaata soomaa: misira, raafuu fi kuduraalee buddeena irratti.",
            )),
        ],
    },
    {
        'name': ("Snacks & Sweets", "መክሰስ እና ጣፋጮች", "Nyaata Salphaa fi Mi'aawaa"),
        'description': (
            "Small bites and something sweet.",
            "ቀላል መክሰስ እና ጣፋጭ።",
            "Nyaata salphaa fi wanta mi'aawaa.",
        ),
        'items': [
            (40, ("Lentil Sambusa", "የምስር ሳምቡሳ", "Sambuusaa Misiraa"), (
                "Crisp pastry filled with spiced lentils.",
                "በቅመም ምስር የተሞላ ስስ ሊጥ።",
                "Bixxillee qal'aa misira qimamaan guutame.",
            )),
            (60, ("Kolo", "ቆሎ", "Qolloo"), (
                "Roasted barley and wheat, the classic coffee-ceremony snack.",
                "የተቆላ ገብስ እና ስንዴ፣ የቡና ቁርስ።",
                "Garbuu fi qamadii akaawame, buna waliin kan dhiyaatu.",
            )),
            (90, ("Chukko", "ጩኮ", "Cuukkoo"), (
                "A traditional Oromo snack of roasted barley flour and spiced butter.",
                "የተቆላ የገብስ ዱቄት በቅመም ቅቤ፣ ባህላዊ የኦሮሞ ምግብ።",
                "Nyaata aadaa Oromoo: daakuu garbuu akaawamee dhadhaa qimamaa waliin.",
            )),
            (50, ("Dabo Kolo", "ዳቦ ቆሎ", "Daabboo Qolloo"), (
                "Crunchy little bread bites with a hint of berbere.",
                "በበርበሬ የተቀመመ ትንንሽ የዳቦ ቁርጥራጮች።",
                "Daabboo xixiqqaa barbaree xiqqoon qimamame.",
            )),
            (120, ("Ambasha with Honey", "አምባሻ ከማር ጋር", "Ambaashaa Damma Waliin"), (
                "Festive spiced bread served with local honey.",
                "ለበዓል የሚጋገር ዳቦ ከማር ጋር።",
                "Daabboo ayyaanaa, damma biyya keessaa waliin.",
            )),
        ],
    },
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
        for entry in MENU:
            name, name_am, name_om = entry['name']
            description, description_am, description_om = entry['description']
            category, _ = Category.objects.update_or_create(
                cafe=cafe, name=name,
                defaults={
                    'name_am': name_am, 'name_om': name_om,
                    'description': description, 'description_am': description_am,
                    'description_om': description_om,
                },
            )
            for price, (item_name, item_am, item_om), (desc, desc_am, desc_om) in entry['items']:
                item, _ = Item.objects.update_or_create(
                    cafe=cafe, category=category, name=item_name,
                    defaults={
                        'name_am': item_am, 'name_om': item_om,
                        'description': desc, 'description_am': desc_am, 'description_om': desc_om,
                        'price': Decimal(price), 'is_available': True,
                    },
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
