from typing import Annotated

import strawberry
import strawberry_django
from django.contrib.auth.models import User as DjangoUser
from django.db import transaction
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


@strawberry.mutation
@transaction.atomic
def register_mutation(input: UserInput) -> User:  # noqa: A002
    # The email is also the username, which has to be unique
    if DjangoUser.objects.filter(username__iexact=input.email).exists():
        message = "Det finnes allerede en person med denne e-posten."
        raise GraphQLError(message, extensions={"code": "EMAIL_TAKEN"})
    user = DjangoUser.objects.create_user(
        first_name=input.first_name,
        last_name=input.last_name,
        email=input.email,
        username=input.email,
    )
    models.UserProfile.objects.create(user=user)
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

    existing = models.Card.objects.select_related("user").filter(uid=uid).first()
    if existing:
        owner = existing.user.get_full_name() or existing.user.get_username()
        return _form_error("uid", f"Kortet er allerede registrert på {owner}. Fjern det først.")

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
