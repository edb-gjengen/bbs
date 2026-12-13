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
    all_orders: list[Order] = strawberry_django.field()
    order_list: list[Order] = strawberry_django.field(pagination=True, ordering=OrderOrdering)

    @strawberry.field(description="The highest balance a deposit may bring someone to.")
    def saldo_max(self) -> int:
        return settings.BBS_SALDO_MAX

    @strawberry.field(description="What one bong pays for: one product, up to this much. Set in the Django admin.")
    def bong_value(self) -> int:
        return models.BarSettings.current().bong_value

    @strawberry.field
    def order_stats(self) -> OrderStats:
        return OrderStats(
            **{
                period: [
                    OrderStatsByTime(**stat)
                    for stat in models.Order.objects.count_by_created_period(period).order_by("period")
                ]
                for period in ["yearly", "monthly", "daily", "hourly"]
            }
        )

    @strawberry.field
    def product_stats(self) -> list[ProductOrderStat]:
        return [
            ProductOrderStat(
                product_name=stat["product_name"],
                data=[Point(**p) for p in stat["data"]],
            )
            for stat in models.OrderLine.objects.product_order_stats().as_series()
        ]
