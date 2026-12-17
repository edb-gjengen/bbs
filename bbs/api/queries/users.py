import strawberry
import strawberry_django
from django.contrib.auth.models import User as DjangoUser
from strawberry import ID

from bbs import models
from bbs.api.types.users import Card, User


@strawberry.type
class UsersQueries:
    @strawberry_django.field
    def all_users(self) -> list[User]:
        return DjangoUser.objects.filter(profile__isnull=False)

    @strawberry.field
    def user(self, user_id: ID) -> User:
        return DjangoUser.objects.get(pk=user_id)

    @strawberry.field(description="The person a scanned card belongs to, or null for an unknown card.")
    def user_by_card(self, uid: str) -> User | None:
        uid = models.normalize_scan(uid)
        if not uid:
            return None
        card = models.Card.objects.select_related("user").filter(uid=uid, user__profile__isnull=False).first()
        return card.user if card else None

    @strawberry.field(description="Those offered in the kasse as someone a Vipps payment or deposit can go to.")
    def vipps_recipients(self) -> list[User]:
        return DjangoUser.objects.filter(profile__vipps_recipient=True).order_by("first_name", "last_name")

    @strawberry.field(description="Every registered card.")
    def all_cards(self) -> list[Card]:
        return models.Card.objects.select_related("user")
