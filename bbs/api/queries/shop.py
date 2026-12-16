from datetime import date

import strawberry
import strawberry_django
from django.conf import settings

from bbs import models
from bbs.api.types.shop import (
    Order,
    OrderOrdering,
    OrderStats,
    OrderStatsByTime,
    Point,
    Product,
    ProductOrderStat,
)


@strawberry.type
class ShopQueries:
    all_products: list[Product] = strawberry_django.field()
    all_orders: list[Order] = strawberry_django.field(pagination=True)
    order_list: list[Order] = strawberry_django.field(pagination=True, ordering=OrderOrdering)

    @strawberry.field(description="How many there are in all, to count the pages of `orderList` with.")
    def order_count(self) -> int:
        return models.Order.objects.count()

    @strawberry.field(description="The highest balance a deposit may bring someone to.")
    def saldo_max(self) -> int:
        return settings.BBS_SALDO_MAX

    @strawberry.field(description="What one bong pays for: one product, up to this much. Set in the Django admin.")
    def bong_value(self) -> int:
        return models.BarSettings.current().bong_value

    @strawberry.field(description="Between two days, both included. Without them, for all time.")
    def order_stats(self, start: date | None = None, end: date | None = None) -> OrderStats:
        return OrderStats(
            **{
                period: [
                    OrderStatsByTime(**stat)
                    for stat in models.Order.objects.count_by_created_period(period, start, end).order_by("period")
                ]
                for period in ["yearly", "monthly", "daily", "hourly"]
            }
        )

    @strawberry.field(description="Between two days, both included. Without them, for all time.")
    def product_stats(self, start: date | None = None, end: date | None = None) -> list[ProductOrderStat]:
        order_lines = models.OrderLine.objects.filter(models.created_between(start, end, "order__created"))
        return [
            ProductOrderStat(
                product_name=stat["product_name"],
                data=[Point(**p) for p in stat["data"]],
            )
            for stat in order_lines.product_order_stats().as_series()
        ]
