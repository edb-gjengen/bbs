from datetime import date
from decimal import Decimal
from enum import Enum
from typing import TYPE_CHECKING, Annotated

import strawberry
import strawberry_django
from strawberry import auto
from strawberry.scalars import JSON

from bbs import models

if TYPE_CHECKING:
    from .users import User


@strawberry.type(description="A country, by its ISO 3166-1 code, with its name in Norwegian and its flag.")
class Country:
    code: str
    name: str
    flag: str = strawberry.field(description="The flag as an emoji.")


@strawberry.enum(description="What a product is served in or, for what isn't a drink, what it is.")
class ProductType(Enum):
    BOKS = models.ProductType.BOKS.value
    FLASKE = models.ProductType.FLASKE.value
    GLASS = models.ProductType.GLASS.value
    VINGLASS = models.ProductType.VINGLASS.value
    SHOT = models.ProductType.SHOT.value
    SNACKS = models.ProductType.SNACKS.value
    SNUS = models.ProductType.SNUS.value


@strawberry_django.filter_type(models.Product)
class ProductFilter:
    id: auto
    active: auto


@strawberry_django.type(models.Product, filters=ProductFilter)
class Product:
    id: auto
    name: auto
    image_url: str
    barcode: auto
    sale_price_int: auto
    sale_price_ext: auto
    volume_liter: auto
    alcohol_percent: auto
    active: auto
    inventory_amount: auto
    updated: auto
    wholesale_unit_price: Decimal
    wholesale_value: Decimal

    # FIXME: stricter types
    @strawberry_django.field(
        description="How many units each person has bought, between two days if given, both included."
    )
    def user_counts(self, root: models.Product, start: date | None = None, end: date | None = None) -> JSON:
        return root.user_counts(start, end)

    @strawberry_django.field(only=["country"], description="Where the product comes from, if that has been set.")
    def country(self, root: models.Product) -> Country | None:
        if not root.country:
            return None
        return Country(code=root.country.code, name=str(root.country.name), flag=root.country.unicode_flag)

    @strawberry_django.field(only=["product_type"], description="Can, bottle, shot and so on, if that has been set.")
    def product_type(self, root: models.Product) -> ProductType | None:
        return ProductType(root.product_type) if root.product_type else None


@strawberry.enum(description="How an order was paid. Bonger can also pay part of an order of another kind.")
class PaymentMethod(Enum):
    SALDO = models.PaymentMethod.SALDO.value
    KONTANT = models.PaymentMethod.KONTANT.value
    VIPPS = models.PaymentMethod.VIPPS.value
    BONG = models.PaymentMethod.BONG.value


@strawberry_django.order_type(models.Order)
class OrderOrdering:
    created: auto


@strawberry_django.type(models.Order)
class Order:
    id: auto
    customer: Annotated["User", strawberry.lazy(".users")] | None
    order_sum: auto
    bong_sum: auto
    created: auto
    orderlines: list["OrderLine"]
    is_external: bool

    @strawberry_django.field(only=["payment_method"])
    def payment_method(self, root: models.Order) -> PaymentMethod:
        return PaymentMethod(root.payment_method)


@strawberry_django.type(models.OrderLine)
class OrderLine:
    id: auto
    order: Order
    product: Product
    amount: auto
    unit_price: auto
    bonger: auto


@strawberry.type
class OrderStatsByTime:
    period: int
    count: str


@strawberry.type
class OrderStats:
    yearly: list[OrderStatsByTime]
    monthly: list[OrderStatsByTime]
    daily: list[OrderStatsByTime]
    hourly: list[OrderStatsByTime]


@strawberry.type
class Point:
    x: str
    y: int


@strawberry.type
class ProductOrderStat:
    product_name: str
    data: list[Point]
