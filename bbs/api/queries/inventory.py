from datetime import datetime
from decimal import Decimal

import strawberry
import strawberry_django
from django.db.models import F, Sum
from django.utils import timezone
from strawberry import ID

from bbs import models
from bbs.api.types.inventory import (
    InventoryReport,
    InventoryReportProduct,
    InventoryTransaction,
    InventoryTransactionOrdering,
    Transaction,
    TransactionOrdering,
    VippsRecipientTotal,
)


def _total(queryset, field: str) -> Decimal:
    return queryset.aggregate(total=Sum(field))["total"] or Decimal(0)


def _vipps_by_recipient(orders, deposits) -> list[VippsRecipientTotal]:
    """Vipps payments and deposits, by whose Vipps they went to, in name order."""
    totals: dict[int, dict] = {}
    for rows, kind, field in ((orders, "orders", "order_sum"), (deposits, "deposits", "amount")):
        by_recipient = (
            rows.filter(vipps_recipient__isnull=False)
            .values("vipps_recipient_id", "vipps_recipient__first_name", "vipps_recipient__last_name")
            .annotate(total=Sum(field))
        )
        for row in by_recipient:
            name = f"{row['vipps_recipient__first_name']} {row['vipps_recipient__last_name']}".strip()
            entry = totals.setdefault(
                row["vipps_recipient_id"], {"name": name, "orders": Decimal(0), "deposits": Decimal(0)}
            )
            entry[kind] = row["total"]
    return [VippsRecipientTotal(**entry) for entry in sorted(totals.values(), key=lambda entry: entry["name"])]


@strawberry.type
class InventoryQueries:
    transaction_list: list[Transaction] = strawberry_django.field(pagination=True, ordering=TransactionOrdering)
    inventory_transaction_list: list[InventoryTransaction] = strawberry_django.field(
        pagination=True,
        ordering=InventoryTransactionOrdering,
    )

    @strawberry.field(description="How many there are in all, to count the pages of `transactionList` with.")
    def transaction_count(self) -> int:
        return models.Transaction.objects.count()

    @strawberry.field(description="How many there are in all, to count the pages of `inventoryTransactionList` with.")
    def inventory_transaction_count(self) -> int:
        return models.InventoryTransaction.objects.count()

    @strawberry.field(description="The last time a product was bought at a price, to compare a new purchase with.")
    def last_purchase(self, product_id: ID) -> InventoryTransaction | None:
        # Corrections take from the stock, or add to it for free
        purchases = models.InventoryTransaction.objects.filter(product_id=product_id, amount__gt=0, unit_price__gt=0)
        return purchases.order_by("-bought_on", "-created", "-pk").first()

    @strawberry.field
    def inventory_report(self, start_time: datetime, end_time: datetime) -> InventoryReport:
        if timezone.is_naive(start_time):
            start_time = timezone.make_aware(start_time)
        if timezone.is_naive(end_time):
            end_time = timezone.make_aware(end_time)
        if start_time > end_time:
            raise ValueError("The report start date must not be after the end date.")

        purchases = (
            # By the day they were bought, also when they were registered later
            models.InventoryTransaction.objects.filter(
                bought_on__range=(timezone.localdate(start_time), timezone.localdate(end_time))
            )
            .values("product_id", "product__name")
            .annotate(units=Sum("amount"), value=Sum(F("amount") * F("unit_price")))
        )
        sales = (
            models.OrderLine.objects.filter(order__created__range=(start_time, end_time))
            .values("product_id", "product__name")
            .annotate(units=Sum("amount"), value=Sum(F("amount") * F("unit_price")))
        )

        product_totals = {}
        for product in purchases:
            product_totals[product["product_id"]] = {
                "product_id": product["product_id"],
                "product_name": product["product__name"],
                "purchase_units": product["units"] or 0,
                "purchase_value": product["value"] or Decimal(0),
                "sales_units": 0,
                "sales_value": Decimal(0),
            }

        for product in sales:
            product_data = product_totals.setdefault(
                product["product_id"],
                {
                    "product_id": product["product_id"],
                    "product_name": product["product__name"],
                    "purchase_units": 0,
                    "purchase_value": Decimal(0),
                    "sales_units": 0,
                    "sales_value": Decimal(0),
                },
            )
            product_data["sales_units"] = product["units"] or 0
            product_data["sales_value"] = product["value"] or Decimal(0)

        product_data = sorted(product_totals.values(), key=lambda product: product["product_name"])
        inventory_purchases = sum((product["purchase_value"] for product in product_data), Decimal(0))
        product_sales = sum((product["sales_value"] for product in product_data), Decimal(0))

        deposits_in_period = models.Transaction.objects.filter(created__range=(start_time, end_time))
        deposits = _total(deposits_in_period, "amount")
        orders = models.Order.objects.filter(created__range=(start_time, end_time))
        by_method = dict(orders.values_list("payment_method").annotate(total=Sum("order_sum")))
        # Only purchases paid from the balance change what people have on it
        balance_orders = models.Order.objects.filter(payment_method=models.PaymentMethod.SALDO)

        def balance_at(**created) -> Decimal:
            return _total(models.Transaction.objects.filter(**created), "amount") - _total(
                balance_orders.filter(**created), "order_sum"
            )

        return InventoryReport(
            products=[InventoryReportProduct(**product) for product in product_data],
            inventory_purchases=inventory_purchases,
            product_sales=product_sales,
            deposits=deposits,
            order_purchases=_total(orders, "order_sum"),
            balance_purchases=by_method.get(models.PaymentMethod.SALDO) or Decimal(0),
            cash_sales=by_method.get(models.PaymentMethod.KONTANT) or Decimal(0),
            vipps_sales=by_method.get(models.PaymentMethod.VIPPS) or Decimal(0),
            vipps_by_recipient=_vipps_by_recipient(orders, deposits_in_period),
            bonger=models.OrderLine.objects.filter(order__in=orders).aggregate(total=Sum("bonger"))["total"] or 0,
            bong_sum=_total(orders, "bong_sum"),
            balance_at_start=balance_at(created__lt=start_time),
            balance_at_end=balance_at(created__lte=end_time),
        )
