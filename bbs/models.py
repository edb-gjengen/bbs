import hashlib  # noqa: EXE002
import re
from collections import Counter, defaultdict
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from itertools import groupby
from operator import itemgetter

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from django_countries.fields import CountryField

EXTERNAL_USER = "Ekstern"
MAX_DIGITS = 9
# Kroner and øre, up to 99 999 999.99
PRICE_MAX_DIGITS = 10
PRICE_DECIMAL_PLACES = 2
ALCOHOL_DECIMAL_PLACES = 1
# Bottles come in 0.275 l and cans in 0.187 l
VOLUME_DECIMAL_PLACES = 3
# A pack's price divided by its units, exact enough that multiplying gives the pack's price back
PURCHASE_DECIMAL_PLACES = 4


def created_between(start: date | None, end: date | None, field: str = "created") -> models.Q:
    """What was created from the start of one day through the end of another, in local time. None is no limit."""
    between = models.Q()
    if start:
        between &= models.Q(**{f"{field}__gte": timezone.make_aware(datetime.combine(start, time.min))})
    if end:
        next_day = datetime.combine(end + timedelta(days=1), time.min)
        between &= models.Q(**{f"{field}__lt": timezone.make_aware(next_day)})
    return between


def _format_counts(per_user):
    """The rows with a name each: "Ada N", or the full name for those who would have the same."""
    counts = []
    full_names = []
    for row in per_user:
        first_name, last_name = row["order__customer__first_name"], row["order__customer__last_name"]
        if first_name is None:
            name = full_name = EXTERNAL_USER
        else:
            name = f"{first_name} {last_name[:1]}".strip()
            full_name = f"{first_name} {last_name}".strip()
        counts.append({"name": name, "count": row["count"]})
        full_names.append(full_name)

    times_used = Counter(row["name"] for row in counts)
    for row, full_name in zip(counts, full_names, strict=True):
        if times_used[row["name"]] > 1:
            row["name"] = full_name
    return counts


def _name_key(first_name: str, last_name: str) -> str:
    """A name as it's compared with others: without extra spaces, and the same in upper and lower case."""
    return " ".join(f"{first_name} {last_name}".split()).casefold()


def namesake(first_name: str, last_name: str, exclude_pk: int | None = None):
    """
    The person with a balance who already has this name, if anyone does. Nobody may share one, since the lists show people by
    name alone. Admin logins without a balance don't count.

    Compared in Python, since SQLite only ignores the case of a to z, not æ, ø and å.
    """
    name = _name_key(first_name, last_name)
    people = get_user_model().objects.filter(profile__isnull=False).exclude(pk=exclude_pk)
    return next(
        (person for person in people.iterator() if _name_key(person.first_name, person.last_name) == name), None
    )


_SCAN_SEPARATORS = re.compile(r"[\s:\-]")


def normalize_scan(value: str) -> str:
    """
    Turn what a reader typed into the form we store and look up.

    Readers differ in how they print the same code: some separate a card's UID bytes
    with colons, dashes or spaces, some use lower case hex. A card registered on one
    reader is still found on another that formats it like that.
    """
    return _SCAN_SEPARATORS.sub("", value or "").upper()


class ProductType(models.TextChoices):
    """What a product is served in or, for what isn't a drink, what it is. Shown as an icon on the menu."""

    BOKS = "boks", "Can"
    FLASKE = "flaske", "Bottle"
    GLASS = "glass", "Glass"
    VINGLASS = "vinglass", "Wine glass"
    SHOT = "shot", "Shot"
    SNACKS = "snacks", "Snacks"
    SNUS = "snus", "Snus"


class MenuGroup(models.TextChoices):
    """The headings on the menu, in the order they have there, when it's grouped."""

    OL = "ol", "Beer"
    CIDER = "cider", "Cider and alcopops"
    VIN = "vin", "Wine"
    SPRIT = "sprit", "Shots and spirits"
    ALKOHOLFRITT = "alkoholfritt", "Alcohol-free"
    SNACKS = "snacks", "Snacks"
    SNUS = "snus", "Snus"


class MenuSort(models.TextChoices):
    """The order of the products on the menu, within each group when it's grouped."""

    PRICE = "price", "Price, cheapest first"
    NAME = "name", "Name, A to Å"


def _unit_price_in_stock(in_stock: int, purchases) -> Decimal | int:
    """What a unit in stock cost, from the amount and unit price of each purchase, oldest first. Not accurate."""
    if in_stock <= 0 or not purchases:
        return 0
    units = 0
    for amount, unit_price in purchases:
        units += amount
        if in_stock <= units:
            return unit_price
    return purchases[0][1]


class ProductQuerySet(models.QuerySet):
    def wholesale_unit_prices(self) -> dict[int, Decimal | int]:
        """`wholesale_unit_price` of each product, by its ID, without a query for each."""
        purchases = defaultdict(list)
        rows = InventoryTransaction.objects.order_by("created").values_list("product_id", "amount", "unit_price")
        for product_id, amount, unit_price in rows:
            purchases[product_id].append((amount, unit_price))
        return {
            product_id: _unit_price_in_stock(in_stock, purchases[product_id])
            for product_id, in_stock in self.values_list("pk", "inventory_amount")
        }


def pays_internal_prices(user) -> bool:
    """External prices are the standard. Only admins and superusers pay the internal ones."""
    return user is not None and (user.is_staff or user.is_superuser)


class Product(models.Model):
    name = models.CharField(max_length=64)
    sale_price_int = models.DecimalField(
        max_digits=PRICE_MAX_DIGITS, decimal_places=PRICE_DECIMAL_PLACES, verbose_name="internal price (kr)"
    )
    sale_price_ext = models.DecimalField(
        max_digits=PRICE_MAX_DIGITS, decimal_places=PRICE_DECIMAL_PLACES, verbose_name="external price (kr)"
    )
    description = models.CharField(max_length=256, blank=True)
    product_type = models.CharField(
        max_length=16,
        choices=ProductType,
        blank=True,
        verbose_name="type",
        help_text="Shown as an icon on the menu.",
    )
    menu_group = models.CharField(
        max_length=16,
        choices=MenuGroup,
        blank=True,
        verbose_name="group on the menu",
        help_text="Used when the menu is grouped, which is chosen in the settings.",
    )
    volume_liter = models.DecimalField(
        max_digits=MAX_DIGITS,
        decimal_places=VOLUME_DECIMAL_PLACES,
        null=True,
        blank=True,
        verbose_name="volume (litres)",
    )
    alcohol_percent = models.DecimalField(
        max_digits=MAX_DIGITS,
        decimal_places=ALCOHOL_DECIMAL_PLACES,
        null=True,
        blank=True,
        verbose_name="alcohol (%)",
    )
    country = CountryField(blank=True, blank_label="(unknown)", verbose_name="country of origin")
    image = models.ImageField(upload_to="products", blank=True)
    barcode = models.CharField(
        max_length=64,
        blank=True,
        help_text="Scan the product with the barcode reader while this field is selected.",
    )
    customer_support = models.CharField(max_length=32, blank=True)
    # FIXME: rename to inventory_quantity
    inventory_amount = models.IntegerField(default=0, verbose_name="in stock")
    always_in_stock = models.BooleanField(
        default=False,
        help_text="For what is poured, like shots, whose stock can't be counted. Sales and purchases don't change "
        "its stock, it never sells out and stays on the menu. Ticking it also puts it for sale.",
    )
    active = models.BooleanField(default=True, verbose_name="for sale")
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True, verbose_name="last updated")

    objects = ProductQuerySet.as_manager()

    @property
    def wholesale_unit_price(self):
        purchases = self.transactions.order_by("created").values_list("amount", "unit_price")
        return _unit_price_in_stock(self.inventory_amount, purchases)

    @property
    def wholesale_value(self):
        if self.always_in_stock:
            return 0
        return self.wholesale_unit_price * self.inventory_amount

    def adjust_inventory(self, amount):
        """
        Change the stock by amount, deactivating the product when it sells out and reactivating it on restock.

        What is always in stock isn't counted, so it's left as it is.
        """
        if self.always_in_stock:
            return
        self.inventory_amount += amount
        if self.inventory_amount <= 0:
            self.active = False
        elif amount > 0:
            self.active = True
        self.save()

    @property
    def image_url(self):
        return self.image.url if self.image else ""

    def user_counts(self, start: date | None = None, end: date | None = None):
        return OrderLine.objects.filter(product=self).user_counts(start, end).get(self.pk, [])

    def __str__(self):  # noqa: DJ012
        return self.name

    def save(self, **kwargs):  # noqa: DJ012
        self.barcode = normalize_scan(self.barcode)
        super().save(**kwargs)

    class Meta:  # noqa: DJ012
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["barcode"],
                condition=~models.Q(barcode=""),
                name="unique_product_barcode",
                violation_error_message="Another product already has this barcode.",
            ),
        ]


class OrderManager(models.Manager):
    def count_by_period(self, start: date | None = None, end: date | None = None) -> dict[str, list[dict]]:
        """
        How many orders were made each year, month, weekday (Monday is 1) and hour.

        Counted here and not in the database: SQLite calls Python for the local time of every row, which is slower.
        """
        created = self.get_queryset().filter(created_between(start, end)).values_list("created", flat=True)
        times = [timezone.localtime(each) for each in created]
        periods = {
            "yearly": Counter(each.year for each in times),
            "monthly": Counter(each.month for each in times),
            "daily": Counter(each.isoweekday() for each in times),
            "hourly": Counter(each.hour for each in times),
        }
        return {
            name: [{"period": period, "count": counts[period]} for period in sorted(counts)]
            for name, counts in periods.items()
        }


class BarSettings(models.Model):
    """Settings the bar changes itself, in the Django admin. There is only ever one row."""

    bong_value = models.PositiveIntegerField(
        default=50,
        validators=[MinValueValidator(1)],
        verbose_name="voucher value (kr)",
        help_text="A voucher (bong) pays for one product, up to this much. A change applies to sales from now on.",
    )
    saldo_max = models.PositiveIntegerField(
        default=5000,
        verbose_name="maximum balance (kr)",
        help_text="A deposit that would take someone's balance above this is refused.",
    )
    vipps_minimum = models.PositiveIntegerField(
        default=200,
        verbose_name="Vipps minimum (kr)",
        help_text="The least that can be paid by Vipps, for a purchase or a deposit. Less is paid in cash.",
    )
    menu_title = models.BooleanField(
        default=True,
        verbose_name="show the title on the menu",
        help_text="Without it, there is room for larger text.",
    )
    menu_flags = models.BooleanField(
        default=True,
        verbose_name="show flags on the menu",
        help_text="Without them, the text is larger when the screen's width is what limits it.",
    )
    menu_icons = models.BooleanField(
        default=True,
        verbose_name="show icons on the menu",
        help_text="Can, bottle, glass and so on. The same goes for these.",
    )
    menu_grouped = models.BooleanField(
        default=False,
        verbose_name="group the products on the menu",
        help_text="Beer, cider and so on, with a heading for each. The group is chosen for each product; "
        "those without one come last, under Annet.",
    )
    menu_sort = models.CharField(
        max_length=16,
        choices=MenuSort,
        default=MenuSort.PRICE,
        verbose_name="order of the menu",
        help_text="Within each group, when the menu is grouped. Products at the same price come in name order.",
    )
    menu_price_dash = models.BooleanField(
        default=False,
        verbose_name="write ,- after prices on the menu",
        help_text="Shows 50,- instead of 50. Prices with øre stay as they are: 24,95.",
    )
    report_webhook = models.URLField(
        max_length=512,
        blank=True,
        verbose_name="webhook for the morning report",
        help_text="Every morning after a day with sales, a short report of the 24 hours before is posted here. "
        "For Discord: Server Settings, Integrations, Webhooks, New Webhook, Copy Webhook URL. Empty sends nothing.",
    )
    report_time = models.TimeField(
        default=time(8, 0),
        verbose_name="time of the morning report",
        help_text="The report covers the 24 hours up to this time. Sent within a minute of it, or when the site "
        "is next running if it was down then.",
    )

    class Meta:
        verbose_name = "settings"
        verbose_name_plural = "settings"

    def __str__(self):
        return "Settings"

    def save(self, **kwargs):
        self.pk = 1
        super().save(**kwargs)

    @classmethod
    def current(cls) -> BarSettings:
        """The settings, or the defaults until someone saves them."""
        return cls.objects.filter(pk=1).first() or cls()


class MorningReport(models.Model):
    """
    A day whose morning report has been seen to, sent or found to have nothing to report.

    Every web process checks whether the report is due; the one that adds the day's row sends it.
    """

    day = models.DateField(unique=True)
    created = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Morning report {self.day}"


class PaymentMethod(models.TextChoices):
    """How an order was paid. Bonger can also pay part of an order; see OrderLine.bonger."""

    SALDO = "saldo", "Balance"
    KONTANT = "kontant", "Cash"
    VIPPS = "vipps", "Vipps"
    # Only when bonger paid the whole order
    BONG = "bong", "Voucher"


class DepositMethod(models.TextChoices):
    """How a deposit was paid."""

    KONTANT = "kontant", "Cash"
    VIPPS = "vipps", "Vipps"


def _vipps_recipient_field(related_name: str):
    return models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name=related_name,
        verbose_name="Vipps recipient",
        help_text="Whose Vipps the money went to, when it was paid by Vipps.",
    )


class Order(models.Model):
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="orders",
        help_text="Empty for external sales.",
    )
    # What was paid, by payment_method: the lines' prices less what bonger covered
    order_sum = models.DecimalField(
        db_column="sum", max_digits=PRICE_MAX_DIGITS, decimal_places=PRICE_DECIMAL_PLACES, verbose_name="total (kr)"
    )
    payment_method = models.CharField(
        max_length=16, choices=PaymentMethod, default=PaymentMethod.SALDO, verbose_name="paid with"
    )
    # What the order's bonger covered, at the bong value when it was sold
    bong_sum = models.DecimalField(
        max_digits=PRICE_MAX_DIGITS,
        decimal_places=PRICE_DECIMAL_PLACES,
        default=0,
        verbose_name="covered by vouchers (kr)",
    )
    vipps_recipient = _vipps_recipient_field("vipps_orders")
    # Chosen by whoever sends the request, so that a second try isn't registered twice
    request_id = models.UUIDField(null=True, unique=True, editable=False)
    created = models.DateTimeField(auto_now_add=True, db_index=True)

    objects = OrderManager()

    def is_external(self):
        return self.customer_id is None

    @transaction.atomic
    def undo(self):
        """Delete the order as if it never happened: the money goes back on the balance, and the goods in stock."""
        if self.customer and self.payment_method == PaymentMethod.SALDO:
            UserProfile.adjust_balance(self.customer, self.order_sum)
        for line in self.orderlines.select_related("product"):
            line.product.adjust_inventory(line.amount)
        self.delete()

    def reciept(self):
        return ", ".join([str(ol) for ol in self.orderlines.all()])

    def __str__(self):  # noqa: DJ012
        return f"{self.customer or 'External'}: {self.order_sum:.2f} kr"


class OrderLineManager(models.QuerySet):
    def user_counts(self, start: date | None = None, end: date | None = None) -> dict[int, list[dict]]:
        """How many units each person has bought, the most first, by the product's ID."""
        name_fields = ["order__customer__first_name", "order__customer__last_name"]
        per_user = (
            self.filter(created_between(start, end, "order__created"))
            # By person and not by name, which two people can share
            .values("product_id", "order__customer_id", *name_fields)
            .annotate(count=Sum("amount"))
            .order_by("product_id", "-count")
        )
        by_product = groupby(per_user, key=itemgetter("product_id"))
        return {product_id: _format_counts(rows) for product_id, rows in by_product}

    def product_order_stats(self) -> list[dict]:
        """
        How many units were sold each day, by product.

        Added up here and not in the database: SQLite calls Python for the local date of every row, which is slower.
        """
        sold = defaultdict(Counter)
        for name, created, amount in self.values_list("product__name", "order__created", "amount"):
            sold[name][timezone.localdate(created)] += amount
        return [
            {"product_name": name, "data": [{"x": day.isoformat(), "y": sold[name][day]} for day in sorted(sold[name])]}
            for name in sorted(sold)
        ]


class OrderLine(models.Model):
    order = models.ForeignKey("bbs.Order", on_delete=models.CASCADE, related_name="orderlines")
    product = models.ForeignKey("bbs.Product", on_delete=models.PROTECT, related_name="orderlines")
    # FIXME: rename to quantity
    amount = models.IntegerField(verbose_name="quantity")
    # FIXME: rename to price
    unit_price = models.DecimalField(max_digits=PRICE_MAX_DIGITS, decimal_places=PRICE_DECIMAL_PLACES)
    # How many of the units were paid with a bong
    bonger = models.PositiveIntegerField(default=0, verbose_name="paid with vouchers")

    objects = OrderLineManager.as_manager()

    @property
    def price(self):
        return self.amount * self.unit_price

    def __str__(self):  # noqa: DJ012
        return f"{self.amount} {self.product} ({self.unit_price:.2f} kr each)"

    class Meta:  # noqa: DJ012
        constraints = [
            models.UniqueConstraint(fields=["order", "product"], name="unique_order_product"),
        ]


class Transaction(models.Model):
    """Money"""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="transactions", verbose_name="person"
    )
    amount = models.DecimalField(
        max_digits=PRICE_MAX_DIGITS, decimal_places=PRICE_DECIMAL_PLACES, verbose_name="amount (kr)"
    )
    payment_method = models.CharField(
        max_length=16,
        choices=DepositMethod,
        blank=True,
        verbose_name="paid with",
        help_text="Empty for deposits from before this was recorded.",
    )
    vipps_recipient = _vipps_recipient_field("vipps_deposits")
    # Chosen by whoever sends the request, so that a second try isn't registered twice
    request_id = models.UUIDField(null=True, unique=True, editable=False)
    created = models.DateTimeField(auto_now_add=True, db_index=True)

    @transaction.atomic
    def undo(self):
        """Delete the deposit, and take the money off the balance again."""
        UserProfile.adjust_balance(self.user, -self.amount)
        self.delete()

    def __str__(self):  # noqa: DJ012
        return f"{self.id}: {self.user}: {self.amount:.2f} kr"

    class Meta:  # noqa: DJ012
        verbose_name = "deposit"
        verbose_name_plural = "deposits"


class InventoryTransaction(models.Model):
    """Goods"""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="inventory_transactions",
        verbose_name="registered by",
    )
    bought_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="inventory_purchases",
        blank=True,
        help_text="Leave empty if it was the one registering it.",
    )
    # When it was registered is in `created`
    bought_on = models.DateField(default=timezone.localdate, db_index=True)
    product = models.ForeignKey(
        "bbs.Product",
        on_delete=models.PROTECT,
        related_name="transactions",
    )
    # FIXME: rename to quantity
    amount = models.IntegerField(verbose_name="quantity", help_text="Units, not packs.")
    # FIXME: rename to price
    unit_price = models.DecimalField(max_digits=MAX_DIGITS, decimal_places=PURCHASE_DECIMAL_PLACES)
    pack_size = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1)],
        verbose_name="units per pack",
        help_text="6 for a six-pack. Quantity and unit price are still for single units.",
    )
    comment = models.TextField(blank=True)
    created = models.DateTimeField(auto_now_add=True, db_index=True)

    @property
    def price(self):
        return self.amount * self.unit_price

    @transaction.atomic
    def undo(self):
        """Delete the purchase or correction, and take it out of the stock again."""
        self.product.adjust_inventory(-self.amount)
        self.delete()

    def __str__(self):  # noqa: DJ012
        return f"{self.id}: {self.user}: {self.product}. {self.amount:.0f} units ({self.unit_price:.2f} kr each)"

    def save(self, **kwargs):  # noqa: DJ012
        if self.bought_by_id is None:
            self.bought_by_id = self.user_id
        super().save(**kwargs)


class UserProfileQuerySet(models.QuerySet):
    def order_sums(self, start: date | None = None, end: date | None = None) -> dict[int, Decimal]:
        """`order_sum_total` of those who have bought something, by the ID of the user."""
        orders = Order.objects.filter(created_between(start, end), customer__isnull=False)
        return dict(orders.values_list("customer_id").annotate(sum=Sum("order_sum")))


class UserProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile", verbose_name="person"
    )
    balance = models.DecimalField(
        max_digits=PRICE_MAX_DIGITS, decimal_places=PRICE_DECIMAL_PLACES, default=0, verbose_name="balance (kr)"
    )
    image = models.URLField(blank=True, verbose_name="picture (link)")
    vipps_recipient = models.BooleanField(
        default=False,
        help_text="Offered in the kasse as someone a Vipps payment or deposit can go to.",
    )

    objects = UserProfileQuerySet.as_manager()

    @classmethod
    def adjust_balance(cls, user, amount: Decimal):
        """Add to what someone has on their balance, or take from it."""
        profile = cls.objects.select_for_update().get(user=user)
        profile.balance += amount
        profile.save()

    def last_purchase(self):
        return self.user.orders.order_by("-created").first()

    def last_purchase_date(self) -> datetime:
        # Lists of people have it from the API's `UserProfile`, rather than a query for each person
        if hasattr(self, "last_order_created"):
            created = self.last_order_created
        else:
            last = self.last_purchase()
            created = last.created if last else None
        return created or datetime.min.replace(tzinfo=UTC)

    def top_months(self, limit=5):
        return (
            Order.objects.filter(customer_id=self.user_id)
            .annotate(period=TruncMonth("created"))
            .values("period")
            .annotate(sum=Sum("order_sum"), count=Count("pk"))
            .order_by("-sum")[:limit]
        )

    def product_order_stats(self):
        return OrderLine.objects.filter(order__customer_id=self.user_id).product_order_stats()

    def order_sum_total(self, start: date | None = None, end: date | None = None) -> Decimal:
        orders = Order.objects.filter(created_between(start, end), customer_id=self.user_id)
        return orders.aggregate(sum=Sum("order_sum"))["sum"] or 0

    def image_url(self) -> str:
        if self.user.email:
            sha256_hash = hashlib.sha256(self.user.email.lower().strip().encode()).hexdigest()
            return f"https://www.gravatar.com/avatar/{sha256_hash}?d=identicon"

        return ""

    def save(self, **kwargs):  # noqa: DJ012
        if not self.image:
            self.image = self.image_url()

        super().save(**kwargs)

    def __str__(self):  # noqa: DJ012
        return f"{self.user}"

    class Meta:  # noqa: DJ012
        verbose_name = "profile"
        verbose_name_plural = "profiles"


class Card(models.Model):
    """
    An NFC/RFID card that identifies a person at the register.

    uid is the card's identifier as the reader reports it (normalized), whatever the
    card type: 4, 7 or 10 byte ISO 14443 UIDs (MIFARE Classic, Ultralight, NTAG,
    DESFire, student cards) or 125 kHz EM4100 IDs, as hex or decimal.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cards", verbose_name="person"
    )
    uid = models.CharField(max_length=64, unique=True, verbose_name="card ID")
    label = models.CharField(max_length=64, blank=True, verbose_name="description")
    created = models.DateTimeField(auto_now_add=True)

    def save(self, **kwargs):
        self.uid = normalize_scan(self.uid)
        super().save(**kwargs)

    def __str__(self):  # noqa: DJ012
        return f"{self.uid} ({self.user})"

    class Meta:  # noqa: DJ012
        ordering = ["-created"]
