from datetime import date
from decimal import Decimal
from enum import Enum
from typing import TYPE_CHECKING, Annotated

import strawberry
import strawberry_django
from strawberry import Info, auto
from strawberry.scalars import JSON

from bbs import models
from bbs.api.rows import for_row

if TYPE_CHECKING:
    from .users import User


@strawberry.type(description="A country, by its ISO 3166-1 code, with its name in Norwegian and its flag.")
class Country:
    code: str
    name: str
    flag: str = strawberry.field(description="The flag as an emoji.")


def country_of(country) -> Country:
    return Country(code=country.code, name=str(country.name), flag=country.unicode_flag)


@strawberry.enum(description="What a product is served in or, for what isn't a drink, what it is.")
class ProductType(Enum):
    BOKS = models.ProductType.BOKS.value
    FLASKE = models.ProductType.FLASKE.value
    GLASS = models.ProductType.GLASS.value
    VINGLASS = models.ProductType.VINGLASS.value
    SHOT = models.ProductType.SHOT.value
    SNACKS = models.ProductType.SNACKS.value
    SNUS = models.ProductType.SNUS.value


@strawberry.enum(description="The order of the products on the menu.")
class MenuSort(Enum):
    PRICE = models.MenuSort.PRICE.value
    NAME = models.MenuSort.NAME.value


@strawberry.enum
class MenuGroup(Enum):
    OL = models.MenuGroup.OL.value
    CIDER = models.MenuGroup.CIDER.value
    VIN = models.MenuGroup.VIN.value
    SPRIT = models.MenuGroup.SPRIT.value
    ALKOHOLFRITT = models.MenuGroup.ALKOHOLFRITT.value
    SNACKS = models.MenuGroup.SNACKS.value
    SNUS = models.MenuGroup.SNUS.value


def _wholesale_unit_price(product: models.Product, info: Info) -> Decimal:
    return for_row(
        info,
        product.pk,
        "wholesale_unit_prices",
        of_all=models.Product.objects.wholesale_unit_prices,
        of_one=lambda: product.wholesale_unit_price,
    )


@strawberry_django.filter_type(models.Product)
class ProductFilter:
    id: auto
    active: auto


@strawberry_django.type(models.Product, filters=ProductFilter)
class Product:
    id: auto
    name: auto
    image_url: str = strawberry_django.field(only=["image"])
    barcode: auto
    sale_price_int: auto
    sale_price_ext: auto
    volume_liter: auto
    alcohol_percent: auto
    active: auto
    inventory_amount: auto
    always_in_stock: bool = strawberry_django.field(
        description="For what is poured, like shots: its stock isn't counted, and it never sells out."
    )
    updated: auto

    @strawberry_django.field(only=["inventory_amount"])
    def wholesale_unit_price(self, root: models.Product, info: Info) -> Decimal:
        return _wholesale_unit_price(root, info)

    @strawberry_django.field(
        only=["inventory_amount", "always_in_stock"], description="Nothing for what is always in stock."
    )
    def wholesale_value(self, root: models.Product, info: Info) -> Decimal:
        if root.always_in_stock:
            return Decimal(0)
        return _wholesale_unit_price(root, info) * root.inventory_amount

    # FIXME: stricter types
    @strawberry_django.field(
        description="How many units each person has bought, between two days if given, both included."
    )
    def user_counts(self, root: models.Product, info: Info, start: date | None = None, end: date | None = None) -> JSON:
        counts = for_row(
            info,
            root.pk,
            ("user_counts", start, end),
            of_all=lambda: models.OrderLine.objects.user_counts(start, end),
            of_one=lambda: root.user_counts(start, end),
        )
        return counts or []

    @strawberry_django.field(only=["country"], description="Where the product comes from, if that has been set.")
    def country(self, root: models.Product) -> Country | None:
        if not root.country:
            return None
        return country_of(root.country)

    @strawberry_django.field(only=["product_type"], description="Can, bottle, shot and so on, if that has been set.")
    def product_type(self, root: models.Product) -> ProductType | None:
        return ProductType(root.product_type) if root.product_type else None

    @strawberry_django.field(only=["menu_group"], description="Beer, cider and so on, if that has been set.")
    def menu_group(self, root: models.Product) -> MenuGroup | None:
        return MenuGroup(root.menu_group) if root.menu_group else None


@strawberry.enum(description="How an order was paid. Bonger can also pay part of an order of another kind.")
class PaymentMethod(Enum):
    SALDO = models.PaymentMethod.SALDO.value
    KONTANT = models.PaymentMethod.KONTANT.value
    VIPPS = models.PaymentMethod.VIPPS.value
    BONG = models.PaymentMethod.BONG.value


@strawberry.enum(description="How a deposit was paid.")
class DepositMethod(Enum):
    KONTANT = models.DepositMethod.KONTANT.value
    VIPPS = models.DepositMethod.VIPPS.value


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
    is_external: bool = strawberry_django.field(only=["customer"])
    vipps_recipient: Annotated["User", strawberry.lazy(".users")] | None = strawberry_django.field(
        description="Whose Vipps the money went to, when it was paid by Vipps."
    )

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
