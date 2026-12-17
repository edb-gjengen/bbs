from typing import Annotated

import strawberry
import strawberry_django
from django.contrib.auth.models import User as DjangoUser
from django.db import transaction
from django.db.models import Q
from django.utils.crypto import get_random_string
from django.utils.text import slugify
from graphql import GraphQLError
from strawberry import ID, Info, auto

from bbs import models
from bbs.api.errors import FieldError, FormErrors
from bbs.api.permissions import is_staff
from bbs.api.types.users import Card, User

STAFF_ONLY_MESSAGE = "Logg inn som administrator for å endre kort."


@strawberry_django.input(DjangoUser)
class UserInput:
    email: auto
    first_name: auto
    last_name: auto


def _card_taken(uid: str) -> str | None:
    """Why the card can't be registered, if it already is. The uid has to be normalized."""
    existing = models.Card.objects.select_related("user").filter(uid=uid).first()
    if not existing:
        return None
    owner = existing.user.get_full_name() or existing.user.get_username()
    return f"Kortet er allerede registrert på {owner}. Fjern det først."


def _username(first_name: str, last_name: str) -> str:
    """A username for someone without an email. Nobody logs in with it, but it is what the Django admin shows."""
    name = slugify(f"{first_name} {last_name}", allow_unicode=True)[:100]
    return f"{name or 'person'}-{get_random_string(6, 'abcdefghjkmnpqrstuvwxyz23456789')}"


def _refusal(code: str, message: str) -> GraphQLError:
    return GraphQLError(message, extensions={"code": code})


@strawberry.mutation(
    description="Create a person, with their card if card_uid is given. They can do without an email. "
    "Only staff may register cards. When the card can't be registered, the person isn't created either."
)
@transaction.atomic
def register_mutation(info: Info, input: UserInput, card_uid: str = "", card_label: str = "") -> User:  # noqa: A002
    email = (input.email or "").strip()
    # The email is also the username, which has to be unique. Those who got theirs later have another username
    if email and DjangoUser.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).exists():
        raise _refusal("EMAIL_TAKEN", "Det finnes allerede en person med denne e-posten.")
    card_uid = models.normalize_scan(card_uid)
    if card_uid:
        if not is_staff(info):
            raise _refusal("STAFF_ONLY", STAFF_ONLY_MESSAGE)
        if taken := _card_taken(card_uid):
            raise _refusal("CARD_TAKEN", taken)

    user = DjangoUser.objects.create_user(
        first_name=input.first_name,
        last_name=input.last_name,
        email=email,
        username=email or _username(input.first_name, input.last_name),
    )
    models.UserProfile.objects.create(user=user)
    if card_uid:
        models.Card.objects.create(uid=card_uid, user=user, label=card_label.strip())
    return user


@strawberry.type
class RegisterCardSuccess:
    card: Card


RegisterCardResponse = Annotated[RegisterCardSuccess | FormErrors, strawberry.union("RegisterCardResponse")]


def _form_error(field: str, message: str) -> FormErrors:
    return FormErrors(message=message, fields=[FieldError(field=field, message=message)])


@strawberry.mutation(description="Connect a card to a person. Staff only.")
@transaction.atomic
def register_card(info: Info, uid: str, user_id: ID, label: str = "") -> RegisterCardResponse:
    if not is_staff(info):
        return _form_error("user", STAFF_ONLY_MESSAGE)

    uid = models.normalize_scan(uid)
    if not uid:
        return _form_error("uid", "Skann et kort først.")

    try:
        user = DjangoUser.objects.get(pk=user_id, profile__isnull=False)
    except DjangoUser.DoesNotExist, ValueError:
        return _form_error("user_id", "Velg hvem kortet tilhører.")

    if taken := _card_taken(uid):
        return _form_error("uid", taken)

    card = models.Card.objects.create(uid=uid, user=user, label=label.strip())
    return RegisterCardSuccess(card=card)


@strawberry.type
class DeleteCardSuccess:
    id: ID


DeleteCardResponse = Annotated[DeleteCardSuccess | FormErrors, strawberry.union("DeleteCardResponse")]


@strawberry.mutation(description="Remove a card from its owner. Staff only.")
def delete_card(info: Info, card_id: ID) -> DeleteCardResponse:
    if not is_staff(info):
        return _form_error("user", STAFF_ONLY_MESSAGE)

    try:
        deleted, _ = models.Card.objects.filter(pk=card_id).delete()
    except ValueError:
        deleted = 0
    if not deleted:
        return _form_error("card_id", "Fant ikke kortet.")
    return DeleteCardSuccess(id=card_id)


@strawberry.type
class UsersMutations:
    create_user = register_mutation
    register_card = register_card
    delete_card = delete_card
