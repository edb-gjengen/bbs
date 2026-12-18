from datetime import date

import strawberry
import strawberry_django
from django_countries import countries
from django_countries.fields import Country as DjangoCountry

from bbs import models
from bbs.api.types.shop import (
    Country,
    MenuSort,
    Order,
    OrderOrdering,
    OrderStats,
    OrderStatsByTime,
    Point,
    Product,
    ProductOrderStat,
    country_of,
)


@strawberry.type
class ShopQueries:
    all_products: list[Product] = strawberry_django.field()
    all_orders: list[Order] = strawberry_django.field(pagination=True)
    order_list: list[Order] = strawberry_django.field(pagination=True, ordering=OrderOrdering)

    @strawberry.field(description="How many there are in all, to count the pages of `orderList` with.")
    def order_count(self) -> int:
        return models.Order.objects.count()

    @strawberry.field(description="Every country a product can come from, by name.")
    def countries(self) -> list[Country]:
        return [country_of(DjangoCountry(code)) for code, _ in countries]

    @strawberry.field(description="The highest balance a deposit may bring someone to. Set in the Django admin.")
    def saldo_max(self) -> int:
        return models.BarSettings.current().saldo_max

    @strawberry.field(description="What one bong pays for: one product, up to this much. Set in the Django admin.")
    def bong_value(self) -> int:
        return models.BarSettings.current().bong_value

    @strawberry.field(description="The least that can be paid by Vipps, in kroner. Set in the Django admin.")
    def vipps_minimum(self) -> int:
        return models.BarSettings.current().vipps_minimum

    @strawberry.field(description="Whether the menu has its title above it. Set in the Django admin.")
    def menu_title(self) -> bool:
        return models.BarSettings.current().menu_title

    @strawberry.field(description="Whether the menu shows the country's flag. Set in the Django admin.")
    def menu_flags(self) -> bool:
        return models.BarSettings.current().menu_flags

    @strawberry.field(description="Whether the menu shows what a product is served in. Set in the Django admin.")
    def menu_icons(self) -> bool:
        return models.BarSettings.current().menu_icons

    @strawberry.field(description="Whether the menu has a heading for each group of products. Set in the Django admin.")
    def menu_grouped(self) -> bool:
        return models.BarSettings.current().menu_grouped

    @strawberry.field(description="The order of the products on the menu. Set in the Django admin.")
    def menu_sort(self) -> MenuSort:
        return MenuSort(models.BarSettings.current().menu_sort)

    @strawberry.field(description="Whether the menu writes 50,- instead of 50. Set in the Django admin.")
    def menu_price_dash(self) -> bool:
        return models.BarSettings.current().menu_price_dash

    @strawberry.field(description="Between two days, both included. Without them, for all time.")
    def order_stats(self, start: date | None = None, end: date | None = None) -> OrderStats:
        periods = models.Order.objects.count_by_period(start, end)
        return OrderStats(**{name: [OrderStatsByTime(**stat) for stat in stats] for name, stats in periods.items()})

    @strawberry.field(description="Between two days, both included. Without them, for all time.")
    def product_stats(self, start: date | None = None, end: date | None = None) -> list[ProductOrderStat]:
        order_lines = models.OrderLine.objects.filter(models.created_between(start, end, "order__created"))
        return [
            ProductOrderStat(
                product_name=stat["product_name"],
                data=[Point(**p) for p in stat["data"]],
            )
            for stat in order_lines.product_order_stats()
        ]
