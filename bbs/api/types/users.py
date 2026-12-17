from datetime import date, datetime
from decimal import Decimal

import strawberry
import strawberry_django
from django.contrib.auth.models import User as DjangoUser
from django.db.models import Max
from strawberry import Info, auto

from bbs import models
from bbs.api.rows import for_row
from bbs.api.types.shop import Point, ProductOrderStat


@strawberry.type
class TopMonth:
    period: str
    count: int
    sum: float


@strawberry_django.type(models.UserProfile)
class UserProfile:
    id: auto
    balance: auto
    image: auto
    vipps_recipient: auto = strawberry_django.field(
        description="Offered in the kasse as someone a Vipps payment or deposit can go to."
    )
    last_purchase_date: datetime = strawberry_django.field(
        only=["user_id"], annotate={"last_order_created": Max("user__orders__created")}
    )

    @strawberry_django.field(
        only=["user_id"], description="What they have bought for in all, between two days if given, both included."
    )
    def order_sum_total(
        self, root: models.UserProfile, info: Info, start: date | None = None, end: date | None = None
    ) -> Decimal:
        total = for_row(
            info,
            root.user_id,
            ("order_sums", start, end),
            of_all=lambda: models.UserProfile.objects.order_sums(start, end),
            of_one=lambda: root.order_sum_total(start, end),
        )
        return total or Decimal(0)

    @strawberry.field()
    def top_months(self) -> list[TopMonth]:
        return [
            TopMonth(period=month["period"], count=month["count"], sum=float(month["sum"]))
            for month in self.top_months()
        ]

    @strawberry.field()
    def product_order_stats(self) -> list[ProductOrderStat]:
        return [
            ProductOrderStat(
                product_name=stat["product_name"],
                data=[Point(**p) for p in stat["data"]],
            )
            for stat in self.product_order_stats()
        ]


@strawberry_django.type(DjangoUser)
class User:
    id: auto
    first_name: auto
    last_name: auto
    profile: UserProfile | None

    @strawberry_django.field(
        only=["first_name", "last_name", "username"],
        description="Their name or, for a login without one, its username. Never an email address.",
    )
    def display_name(self, root: DjangoUser) -> str:
        return root.get_full_name() or root.username.partition("@")[0]

    @strawberry_django.field(
        only=["is_staff", "is_superuser"],
        description="Buys at internal prices, as admins and superusers do. Everyone else pays external prices.",
    )
    def internal_prices(self, root: DjangoUser) -> bool:
        return models.pays_internal_prices(root)


@strawberry_django.type(models.Card)
class Card:
    id: auto
    uid: auto
    label: auto
    created: auto
    user: User
