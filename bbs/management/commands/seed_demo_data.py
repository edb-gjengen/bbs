import os
import random
from datetime import datetime, time, timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote

from django.contrib.auth import get_user_model
from django.core.files import File
from django.core.management import BaseCommand, CommandParser
from django.db import transaction as db_transaction
from django.db.models import Sum
from django.utils import timezone
from django.utils.text import slugify

from bbs.models import (
    Card,
    InventoryTransaction,
    Order,
    OrderLine,
    PaymentMethod,
    Product,
    Transaction,
    UserProfile,
    pays_internal_prices,
)

# Some users go by first name only, which the frontend handles differently.
# Offered in the kasse as someone a Vipps payment or deposit can go to
DEMO_VIPPS_RECIPIENTS = ("demo-ada", "demo-kari")
DEMO_USERS = (
    ("demo-ada", "Ada", "Nord", "ada@example.test", Decimal("300.0")),
    ("demo-bjørn", "Bjørn", "Berg", "bjorn@example.test", Decimal("250.0")),
    ("demo-casey", "Casey", "Sol", "casey@example.test", Decimal("200.0")),
    ("demo-kari", "Kari", "Nordmann", "kari@example.test", Decimal("400.0")),
    ("demo-ole-martin", "Ole-Martin", "Ødegård", "ole-martin@example.test", Decimal("300.0")),
    ("demo-solveig", "Solveig", "", "solveig@example.test", Decimal("250.0")),
    ("demo-trygve", "Trygve", "Halvorsen", "trygve@example.test", Decimal("200.0")),
    ("demo-ingrid", "Ingrid", "Bakken", "ingrid@example.test", Decimal("350.0")),
    ("demo-håkon", "Håkon", "", "hakon@example.test", Decimal("150.0")),
)

# What the bar had for sale in December 2026, from its old menu's spreadsheet
# name, product_type, menu_group, country, volume_liter, alcohol_percent, sale_price_ext
DEMO_PRODUCTS = (
    ("Bacardi Breezer (assortert)", "flaske", "cider", "GB", "0.275", "4", "50"),
    ("Coca-Cola", "boks", "alkoholfritt", "US", "0.33", "0", "25"),
    ("Frydenlund Juicy IPA", "boks", "ol", "NO", "0.5", "4.6", "50"),
    ("Grevens Cider (assortert)", "boks", "cider", "NO", "0.5", "4.5", "50"),
    ("Grevens Hard Seltzer (assortert)", "boks", "cider", "NO", "0.5", "4.7", "50"),
    ("Guinness", "boks", "ol", "IE", "0.44", "4.2", "75"),
    ("Hansa Mango IPA", "boks", "ol", "NO", "0.5", "4.7", "50"),
    ("Hansa Pilsner", "boks", "ol", "NO", "0.5", "4.7", "50"),
    ("Jinro Soju", "flaske", "sprit", "KR", "0.36", "13", "150"),
    ("Kronenbourg 1664 Blanc", "boks", "ol", "FR", "0.5", "4.7", "50"),
    ("Mack Isbjørn Lite", "boks", "ol", "NO", "0.5", "4.5", "50"),
    ("Munkholm", "boks", "alkoholfritt", "NO", "0.33", "0", "0"),
    ("Nordlands pils", "boks", "ol", "NO", "0.5", "4.5", "50"),
    ("Norrlands Guld", "boks", "ol", "SE", "0.5", "4.7", "50"),
    ("Norrlands Guld Lite", "boks", "ol", "SE", "0.5", "4.7", "50"),
    ("Red Bull", "boks", "alkoholfritt", "AT", "0.25", "0", "25"),
    ("Ringnes Pilsner", "boks", "ol", "NO", "0.5", "4.6", "50"),
    ("SHOT (over 25%)", "shot", "sprit", "", "0.04", "40", "50"),
    ("SHOT (under 25%)", "shot", "sprit", "", "0.04", "20", "25"),
    ("Somersby Cider (assortert)", "boks", "cider", "DK", "0.5", "4.5", "50"),
    ("Urge", "boks", "alkoholfritt", "US", "0.25", "0", "25"),
    ("Hartwall Original Long Drink Grapefruit", "boks", "cider", "FI", "0.33", "5.5", "50"),
    ("Brooklyn Special Effects Hoppy Lager", "flaske", "alkoholfritt", "US", "0.33", "0", "25"),
    ("Bavaria Premium (glutenfri)", "boks", "ol", "NL", "0.5", "5", "50"),
    ("Tuborg Grøn / Rød / Classic", "flaske", "ol", "DK", "0.33", "4.6", "50"),
    ("Luremus Cock-Tails Limoncello", "boks", "cider", "NO", "0.33", "4.7", "50"),
    ("3x små Tuborg", "boks", "ol", "NO", "0.99", "4.7", "100"),
)
# The spreadsheet has one price, the external one; people with a balance get 20 % off
DEMO_INTERNAL_SHARE = Decimal("0.8")

DEMO_STOCK = 30
DEMO_PACK_SIZE = 6

# user index, days ago, (product name, amount) lines
DEMO_ORDERS = (
    (0, 26, (("Ringnes Pilsner", 2), ("Coca-Cola", 1))),
    (1, 21, (("Hansa Pilsner", 2), ("Frydenlund Juicy IPA", 1))),
    (2, 13, (("Guinness", 1),)),
    (3, 24, (("Hansa Pilsner", 2), ("Coca-Cola", 1))),
    (4, 19, (("Guinness", 2),)),
    (5, 15, (("Ringnes Pilsner", 1), ("Frydenlund Juicy IPA", 1))),
    (6, 11, (("Jinro Soju", 1),)),
    (7, 8, (("Frydenlund Juicy IPA", 2), ("Hansa Pilsner", 1))),
    (3, 4, (("Ringnes Pilsner", 1), ("Hansa Pilsner", 1))),
    (8, 2, (("Coca-Cola", 3),)),
    (4, 1, (("Hansa Pilsner", 2),)),
)

# Demo barcodes are EAN-13 codes in the 200 range, which is reserved for in-store use and never on real
# products, so they can't clash with a can scanned later. Demo cards get made-up UIDs.
DEMO_BARCODE_PREFIX = "2000000"
DEMO_CARD_PREFIX = "DE30"
DEMO_CARD_LABEL = "Demokort"


def ean13(first_twelve: str) -> str:
    """Adds the check digit to a 12-digit EAN-13 code."""
    total = sum(int(digit) * (3 if index % 2 else 1) for index, digit in enumerate(first_twelve))
    return first_twelve + str(-total % 10)


def demo_barcode(index: int) -> str:
    return ean13(f"{DEMO_BARCODE_PREFIX}{index + 1:05d}")


def demo_card_uid(index: int) -> str:
    return f"{DEMO_CARD_PREFIX}{index + 1:04X}"


# Photos for the beers, by style; the other products show their initials. Public domain and CC0 pictures from
# Wikimedia Commons, credited in bbs/demo_photos/CREDITS.md
DEMO_PHOTO_DIR = Path(__file__).resolve().parents[2] / "demo_photos"
DEMO_PHOTOS = {
    "Bavaria Premium (glutenfri)": "amber-lager-tall",
    "Brooklyn Special Effects Hoppy Lager": "amber-pint",
    "Frydenlund Juicy IPA": "red-ale-pint",
    "Guinness": "stout-pint",
    "Hansa Mango IPA": "bitter-mug",
    "Hansa Pilsner": "lager-with-bread",
    "Kronenbourg 1664 Blanc": "lager-mug",
    "Mack Isbjørn Lite": "two-pints",
    "Munkholm": "lager-with-bread",
    "Nordlands pils": "lager-mug",
    "Norrlands Guld": "amber-lager-tall",
    "Norrlands Guld Lite": "two-pints",
    "Ringnes Pilsner": "lager-mug",
    "Tuborg Grøn / Rød / Classic": "coloured-bottles",
    "3x små Tuborg": "two-pints",
}


# Extra random users for --size
FIRST_NAMES = (
    "Ola", "Kari", "Per", "Anne", "Lars", "Ingrid", "Bjørn", "Marit", "Geir", "Hanne", "Knut", "Liv",
    "Nils", "Solveig", "Erik", "Astrid", "Håkon", "Sigrid", "Trygve", "Randi", "Espen", "Tone", "Magnus",
    "Silje", "Henrik", "Maren", "Sander", "Ida", "Jonas", "Emma", "Mathias", "Nora", "Tobias", "Thea",
    "Vegard", "Kristin", "Ole-Martin", "Anne-Lise", "Frode", "Gunnhild",
)  # fmt: skip
LAST_NAMES = (
    "Hansen", "Johansen", "Olsen", "Larsen", "Andersen", "Pedersen", "Nilsen", "Kristiansen", "Jensen",
    "Karlsen", "Berg", "Haugen", "Hagen", "Johnsen", "Andreassen", "Jakobsen", "Dahl", "Lund", "Halvorsen",
    "Eriksen", "Bakken", "Moen", "Strand", "Ødegård",
)  # fmt: skip

SIZE_PRESETS = {
    "small": {"users": 6, "orders": 40, "days": 30},
    "medium": {"users": 15, "orders": 300, "days": 180},
    "large": {"users": 40, "orders": 1500, "days": 365},
}
FIRST_NAME_ONLY_PROB = 0.35  # users registered with just a first name
EXTERNAL_ORDER_PROB = 0.10  # orders with no customer (Ekstern), paid in cash or, every third, by Vipps
WITHDRAWAL_PROB = 0.10  # users who have had money paid back out


def avatar_url(email: str) -> str:
    return f"https://i.pravatar.cc/150?u={quote(email)}"


def ascii_name(name: str) -> str:
    return name.lower().replace("ø", "o").replace("å", "a").replace("æ", "ae")


class Command(BaseCommand):
    help = "Create repeatable demo users, products, deposits, and orders for local testing."

    def add_arguments(self, parser: CommandParser):
        parser.add_argument(
            "--size",
            choices=sorted(SIZE_PRESETS),
            help="Also generate random users, orders and deposits on top of the demo data. Adds more on every run.",
        )
        parser.add_argument("--users", type=int, help="Number of random users (overrides --size).")
        parser.add_argument("--orders", type=int, help="Number of random orders (overrides --size).")
        parser.add_argument("--days", type=int, help="Spread random activity over this many past days.")
        parser.add_argument("--seed", type=int, help="Seed for the random data, for reproducible output.")

    def handle(self, *args, **options):  # noqa: ARG002
        users = self.seed_users()
        products = self.seed_products(users[0][0])
        self.seed_deposits(users)
        self.seed_orders(users, products)
        self.update_balances(users)
        self.create_admin()

        if options["size"]:
            preset = SIZE_PRESETS[options["size"]]
            generator = RandomData(
                random.Random(options["seed"]),  # noqa: S311
                days=options["days"] or preset["days"],
            )
            with db_transaction.atomic():
                generator.run(
                    products=list(products.values()),
                    n_users=options["users"] or preset["users"],
                    n_orders=options["orders"] or preset["orders"],
                )
            self.stdout.write(
                f"Generated {generator.n_users} random users and {generator.n_orders} random orders "
                f"over {generator.days} days.",
            )

        barcodes = self.seed_barcodes()
        cards = self.seed_cards(users)
        pictures = self.seed_pictures()
        self.stdout.write(
            f"Demo barcodes on {barcodes} products, demo cards for {cards} people, and photos for {pictures} products.",
        )

        self.stdout.write(self.style.SUCCESS("Demo data is ready."))
        if not os.environ.get("BBS_SEED_ADMIN_PASSWORD"):
            self.stdout.write("Create an admin login with: uv run manage.py createsuperuser")

    @staticmethod
    def seed_users():
        user_model = get_user_model()
        users = []
        for username, first_name, last_name, email, deposit_amount in DEMO_USERS:
            user, _ = user_model.objects.get_or_create(
                username=username,
                defaults={"first_name": first_name, "last_name": last_name, "email": email},
            )
            UserProfile.objects.get_or_create(
                user=user,
                defaults={"image": avatar_url(email), "vipps_recipient": username in DEMO_VIPPS_RECIPIENTS},
            )
            users.append((user, deposit_amount))
        return users

    @staticmethod
    def seed_products(stock_user) -> dict[str, Product]:
        products = {}
        for name, product_type, menu_group, country, volume, alcohol, sale_price_ext in DEMO_PRODUCTS:
            sale_price_int = Decimal(sale_price_ext) * DEMO_INTERNAL_SHARE
            product, created = Product.objects.get_or_create(
                name=name,
                defaults={
                    "product_type": product_type,
                    "menu_group": menu_group,
                    "country": country,
                    "volume_liter": Decimal(volume),
                    "alcohol_percent": Decimal(alcohol),
                    "sale_price_int": sale_price_int,
                    "sale_price_ext": Decimal(sale_price_ext),
                    "inventory_amount": DEMO_STOCK,
                    # Poured, so how much is left can't be counted
                    "always_in_stock": product_type == "shot",
                },
            )
            products[name] = product
            if created:
                InventoryTransaction.objects.create(
                    user=stock_user,
                    product=product,
                    comment="Demo opening stock",
                    amount=DEMO_STOCK,
                    unit_price=sale_price_int * Decimal("0.6"),
                    pack_size=DEMO_PACK_SIZE,
                )
        return products

    def seed_deposits(self, users):
        for index, (user, deposit_amount) in enumerate(users):
            created_at = self.timestamp(days_ago=32 + index)
            deposit, created = Transaction.objects.get_or_create(
                user=user,
                created=created_at,
                defaults={"amount": deposit_amount},
            )
            if created:
                deposit.created = created_at
                deposit.save(update_fields=["created"])

    def seed_orders(self, users, products):
        for user_index, days_ago, lines in DEMO_ORDERS:
            user = users[user_index][0]
            created_at = self.timestamp(days_ago=days_ago)
            total = sum(
                (products[name].sale_price_ext * amount for name, amount in lines),
                start=Decimal(0),
            )
            order, created = Order.objects.get_or_create(
                customer=user,
                created=created_at,
                defaults={"order_sum": total},
            )
            if created:
                order.created = created_at
                order.save(update_fields=["created"])
                for name, amount in lines:
                    product = products[name]
                    OrderLine.objects.create(
                        order=order,
                        product=product,
                        amount=amount,
                        unit_price=product.sale_price_ext,
                    )
                    product.inventory_amount -= amount
                    product.save(update_fields=["inventory_amount"])

    @staticmethod
    def seed_barcodes() -> int:
        """Gives each demo product that exists and has no barcode its own demo barcode."""
        count = 0
        for index, (name, *_) in enumerate(DEMO_PRODUCTS):
            barcode = demo_barcode(index)
            product = Product.objects.filter(name=name).first()
            if product is None or (product.barcode and product.barcode != barcode):
                continue
            if Product.objects.filter(barcode=barcode).exclude(pk=product.pk).exists():
                continue
            if product.barcode != barcode:
                product.barcode = barcode
                product.save(update_fields=["barcode"])
            count += 1
        return count

    @staticmethod
    def seed_pictures() -> int:
        """Gives each beer without a picture a photo, so the kasse's product photos can be seen."""
        count = 0
        for name, photo_name in DEMO_PHOTOS.items():
            product = Product.objects.filter(name=name).first()
            if product is None or product.image:
                continue
            with (DEMO_PHOTO_DIR / f"{photo_name}.jpg").open("rb") as photo:
                product.image.save(f"demo-{slugify(ascii_name(name))}.jpg", File(photo))
            count += 1
        return count

    @staticmethod
    def seed_cards(users) -> int:
        """Gives each demo user a demo card, leaving cards registered by hand alone."""
        count = 0
        for index, (user, _) in enumerate(users):
            card, _ = Card.objects.get_or_create(
                uid=demo_card_uid(index),
                defaults={"user": user, "label": DEMO_CARD_LABEL},
            )
            count += card.user_id == user.pk
        return count

    @staticmethod
    def update_balances(users):
        for user, _ in users:
            deposits = Transaction.objects.filter(user=user).aggregate(total=Sum("amount"))["total"] or Decimal(0)
            purchases = Order.objects.filter(customer=user, payment_method=PaymentMethod.SALDO).aggregate(
                total=Sum("order_sum")
            )["total"] or Decimal(0)
            profile = user.profile
            profile.balance = deposits - purchases
            profile.save(update_fields=["balance"])

    def create_admin(self):
        admin_password = os.environ.get("BBS_SEED_ADMIN_PASSWORD")
        if not admin_password:
            return

        user_model = get_user_model()
        if user_model.objects.filter(username="admin").exists():
            self.stdout.write("Existing 'admin' account left unchanged.")
        else:
            user_model.objects.create_superuser(
                username="admin",
                email="admin@example.test",
                password=admin_password,
            )
            self.stdout.write("Created superuser 'admin'.")

    @staticmethod
    def timestamp(days_ago: int) -> datetime:
        date = timezone.localdate() - timedelta(days=days_ago)
        return timezone.make_aware(datetime.combine(date, time(hour=12)))


class RandomData:
    """Random users, restocks, orders and deposits spread over time, for realistic stats."""

    def __init__(self, rng: random.Random, days: int):
        self.rng = rng
        self.days = days
        self.end = timezone.now()
        self.start = self.end - timedelta(days=days)
        self.n_users = 0
        self.n_orders = 0

    def run(self, products: list, n_users: int, n_orders: int):
        users = self.create_users(n_users)
        self.restock(products, users)
        spent = self.create_orders(users, products, n_orders)
        self.create_money(users, spent)

    def random_time(self):
        span = int((self.end - self.start).total_seconds())
        return self.start + timedelta(seconds=self.rng.randint(0, max(span, 1)))

    @staticmethod
    def set_created(obj, created):
        # created is auto_now_add, so backdate with an update
        type(obj).objects.filter(pk=obj.pk).update(created=created)

    def create_users(self, n: int) -> list:
        user_model = get_user_model()
        users = []
        for _ in range(n):
            first = self.rng.choice(FIRST_NAMES)
            last = "" if self.rng.random() < FIRST_NAME_ONLY_PROB else self.rng.choice(LAST_NAMES)
            base = ".".join(ascii_name(part) for part in (first, last) if part)
            email = f"{base}@example.test"
            suffix = 1
            while user_model.objects.filter(username=email).exists():
                suffix += 1
                email = f"{base}{suffix}@example.test"

            user = user_model.objects.create_user(username=email, email=email, first_name=first, last_name=last)
            UserProfile.objects.create(user=user, image=avatar_url(email))
            users.append(user)
        self.n_users = len(users)
        return users

    def restock(self, products: list, users: list):
        for product in products:
            wholesale = (product.sale_price_int * Decimal("0.6")).quantize(Decimal("0.1"))
            for _ in range(self.rng.randint(1, 3)):
                amount = self.rng.choice([24, 48, 60, 120])
                created = self.random_time()
                restock = InventoryTransaction.objects.create(
                    bought_on=timezone.localdate(created),
                    user=self.rng.choice(users),
                    product=product,
                    amount=amount,
                    unit_price=wholesale,
                    comment="Innkjøp",
                )
                self.set_created(restock, created)
                product.inventory_amount += amount
            product.save(update_fields=["inventory_amount"])

    def create_orders(self, users: list, products: list, n_orders: int) -> dict:
        spent = {user.pk: Decimal(0) for user in users}
        # Vipps payments go to someone set up to take them, if anyone is
        vipps_to = get_user_model().objects.filter(profile__vipps_recipient=True).order_by("pk").first()
        for i in range(n_orders):
            customer = None if self.rng.random() < EXTERNAL_ORDER_PROB else self.rng.choice(users)
            # Mostly a single product, occasionally two or three
            n_lines = self.rng.choices([1, 2, 3], weights=[60, 30, 10])[0]
            lines = []
            order_sum = Decimal(0)
            for product in self.rng.sample(products, n_lines):
                amount = self.rng.choices([1, 2, 3, 6], weights=[55, 30, 10, 5])[0]
                unit_price = product.sale_price_int if pays_internal_prices(customer) else product.sale_price_ext
                lines.append(OrderLine(product=product, amount=amount, unit_price=unit_price))
                order_sum += unit_price * amount
                product.inventory_amount = max(0, product.inventory_amount - amount)

            # Ekstern's method doesn't draw from rng, so --seed gives the same people and products as before
            ekstern_method = PaymentMethod.VIPPS if i % 3 == 0 else PaymentMethod.KONTANT
            method = PaymentMethod.SALDO if customer else ekstern_method
            order = Order.objects.create(
                customer=customer,
                order_sum=order_sum,
                payment_method=method,
                vipps_recipient=vipps_to if method == PaymentMethod.VIPPS else None,
            )
            for line in lines:
                line.order = order
            OrderLine.objects.bulk_create(lines)
            self.set_created(order, self.random_time())
            if customer:
                spent[customer.pk] += order_sum

        for product in products:
            product.save(update_fields=["inventory_amount"])
        self.n_orders = n_orders
        return spent

    def create_money(self, users: list, spent: dict):
        """Round deposits covering what each user spent, plus rare withdrawals within the leftover buffer."""
        for user in users:
            buffer = Decimal(self.rng.choice([0, 50, 100, 200, 300, 400]))
            remaining = spent[user.pk] + buffer
            net = Decimal(0)
            while remaining > 0:
                amount = min(Decimal(self.rng.choice([100, 200, 200, 300, 500])), remaining)
                deposit = Transaction.objects.create(user=user, amount=amount)
                self.set_created(deposit, self.random_time())
                net += amount
                remaining -= amount

            if buffer > 0 and self.rng.random() < WITHDRAWAL_PROB:
                withdrawal = Decimal(self.rng.randint(1, int(buffer)))
                payout = Transaction.objects.create(user=user, amount=-withdrawal)
                self.set_created(payout, self.random_time())
                net -= withdrawal

            user.profile.balance = net - spent[user.pk]
            user.profile.save(update_fields=["balance"])
