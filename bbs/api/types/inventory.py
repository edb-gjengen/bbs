from decimal import Decimal
from typing import TYPE_CHECKING, Annotated

import strawberry
import strawberry_django
from strawberry import ID, auto

from bbs import models

if TYPE_CHECKING:
    from .shop import Product
    from .users import User


@strawberry_django.order_type(models.Transaction)
class TransactionOrdering:
    created: auto


@strawberry_django.type(models.Transaction)
class Transaction:
    id: auto
    user: Annotated["User", strawberry.lazy(".users")]
    amount: auto
    created: auto


@strawberry_django.type(models.InventoryTransaction)
class InventoryTransaction:
    id: auto
    user: Annotated["User", strawberry.lazy(".users")] = strawberry_django.field(description="Who registered it.")
    bought_by: Annotated["User", strawberry.lazy(".users")]
    bought_on: auto
    product: Annotated["Product", strawberry.lazy(".shop")]
    amount: auto
    unit_price: auto
    pack_size: auto
    comment: auto
    created: auto = strawberry_django.field(description="When it was registered.")


@strawberry_django.order_type(models.InventoryTransaction)
class InventoryTransactionOrdering:
    created: auto


@strawberry.type
class InventoryReportProduct:
    product_id: ID
    product_name: str
    purchase_units: int
    purchase_value: Decimal
    sales_units: int
    sales_value: Decimal


@strawberry.type
class InventoryReport:
    products: list[InventoryReportProduct]
    inventory_purchases: Decimal
    product_sales: Decimal
    deposits: Decimal
    order_purchases: Decimal = strawberry.field(description="Paid for orders in the period, by any method.")
    balance_purchases: Decimal = strawberry.field(description="Paid from people's balances in the period.")
    cash_sales: Decimal = strawberry.field(description="Paid in cash in the period.")
    vipps_sales: Decimal = strawberry.field(description="Paid by Vipps in the period.")
    bonger: int = strawberry.field(description="Bonger taken in the period.")
    bong_sum: Decimal = strawberry.field(description="What the bonger taken in the period paid for.")
    balance_at_start: Decimal = strawberry.field(description="What people had on their balances at the start.")
    balance_at_end: Decimal
