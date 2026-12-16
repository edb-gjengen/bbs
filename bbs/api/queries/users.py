import strawberry
from django.contrib.auth.models import User as DjangoUser
from django.db.models import Prefetch
from strawberry import ID, Info

from bbs import models
from bbs.api.permissions import is_staff
from bbs.api.types.users import Card, User, Viewer


@strawberry.type
class UsersQueries:
    @strawberry.field
    def all_users(self) -> list[User]:
        # All the profiles in one query, however many people there are
        profiles = Prefetch("profile", models.UserProfile.objects.with_last_purchase())
        return DjangoUser.objects.filter(profile__isnull=False).prefetch_related(profiles)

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

    @strawberry.field(description="Every registered card. Only staff may list them.")
    def all_cards(self, info: Info) -> list[Card]:
        if not is_staff(info):
            return []
        return models.Card.objects.select_related("user")

    @strawberry.field
    def viewer(self, info: Info) -> Viewer:
        user = info.context.request.user
        return Viewer(
            is_authenticated=user.is_authenticated,
            is_staff=is_staff(info),
            username=user.get_username() if user.is_authenticated else "",
        )
