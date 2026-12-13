from decimal import Decimal
from typing import Annotated, Union

import strawberry
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from strawberry import ID

from bbs import models
from bbs.api.errors import Error, FieldError, FormErrors
from bbs.api.types.inventory import Transaction
from bbs.api.types.shop import Order, PaymentMethod

UserModel = get_user_model()


@strawberry.input
class OrderLineInput:
    product_id: ID
    amount: int
    bonger: int = strawberry.field(default=0, description="How many of the units are paid with a bong.")


@strawberry.type
class CreateOrderSuccess:
    order: Order


@strawberry.type
class InsufficientFunds(Error):  # noqa: N818
    amount_lacking: float


CreateOrderResponse = Annotated[
    Union[CreateOrderSuccess, InsufficientFunds, FormErrors], strawberry.union("CreateOrderResponse")  # noqa: UP007
]


class _Refused(Exception):  # noqa: N818
    """An order that can't be made, with the message for the field at fault."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.errors = FormErrors(message=message, fields=[FieldError(field=field, message=message)])


def _customer(customer_id: ID, is_external: bool):  # noqa: FBT001
    """The person buying, or None for Ekstern."""
    try:
        user = UserModel.objects.get(pk=customer_id)
    except UserModel.DoesNotExist, ValueError:
        user = None
    if user is None and not is_external:
        raise _Refused("customer_id", "Du har ikke valgt hvem som skal kjøpe.")
    return None if is_external else user


def _priced_lines(order_lines: list[OrderLineInput], is_external: bool):  # noqa: FBT001
    """The order lines at the buyer's prices, with what they cost in all and what their bonger cover."""
    if not order_lines:
        raise _Refused("order_lines", "Du har ikke valgt hva du skal kjøpe.")
    bong_value = Decimal(models.BarSettings.current().bong_value)
    lines = []
    total = bong_sum = Decimal(0)
    for line in order_lines:
        if line.amount <= 0:
            raise _Refused("order_lines", "Antallet må være minst 1.")
        if not 0 <= line.bonger <= line.amount:
            raise _Refused("order_lines", "Det kan ikke være flere bonger enn varer.")
        product = get_object_or_404(models.Product, pk=line.product_id)
        price = product.sale_price_ext if is_external else product.sale_price_int
        lines.append(models.OrderLine(product=product, amount=line.amount, unit_price=price, bonger=line.bonger))
        total += line.amount * price
        bong_sum += line.bonger * min(price, bong_value)
    return lines, total, bong_sum


def _payment_method(requested: PaymentMethod | None, user, to_pay: Decimal, bong_sum: Decimal):
    """How the rest after bonger is paid: as asked, by default from the balance, or in cash for Ekstern."""
    if to_pay == 0 and bong_sum > 0:
        return models.PaymentMethod.BONG
    if requested is None:
        return models.PaymentMethod.SALDO if user else models.PaymentMethod.KONTANT
    method = models.PaymentMethod(requested.value)
    if method == models.PaymentMethod.SALDO and user is None:
        raise _Refused("payment_method", "Ekstern har ingen saldo å betale med.")
    if method == models.PaymentMethod.BONG:
        raise _Refused("payment_method", "Bongene dekker ikke hele beløpet.")
    return method


@strawberry.mutation
@transaction.atomic
def create_order(
    customer_id: ID,
    order_lines: list[OrderLineInput],
    is_external: bool = False,  # noqa: FBT001
    payment_method: PaymentMethod | None = None,
) -> CreateOrderResponse:
    """
    Sells the order lines, at external prices for Ekstern. A person pays from their balance by default, and
    Ekstern in cash; both can pay in cash or by Vipps instead. Bonger pay for single units, each up to the
    bong value, and the rest is paid by the payment method.
    """
    try:
        user = _customer(customer_id, is_external)
        lines, total, bong_sum = _priced_lines(order_lines, is_external)
        to_pay = total - bong_sum
        method = _payment_method(payment_method, user, to_pay, bong_sum)
    except _Refused as refused:
        return refused.errors

    if method == models.PaymentMethod.SALDO and user.profile.balance < to_pay:
        return InsufficientFunds(
            message="Du har ikke nok penger på bok.",
            amount_lacking=float(abs(to_pay - user.profile.balance)),
        )

    for line in lines:
        line.product.adjust_inventory(-line.amount)
    order = models.Order.objects.create(customer=user, order_sum=to_pay, payment_method=method, bong_sum=bong_sum)
    for line in lines:
        line.order = order
    models.OrderLine.objects.bulk_create(lines)

    if method == models.PaymentMethod.SALDO:
        user.profile.balance -= to_pay
        user.profile.save()

    return CreateOrderSuccess(order=order)


@strawberry.type
class CreateDepositSuccess:
    transaction: Transaction


@strawberry.type
class AboveMaxSaldo(Error):  # noqa: N818
    max_saldo: float
    above: float


CreateDepositResponse = Annotated[
    Union[CreateDepositSuccess, AboveMaxSaldo, FormErrors], strawberry.union("CreateDepositResponse")  # noqa: UP007
]


@strawberry.mutation
@transaction.atomic
def create_deposit(user_id: ID, amount: int) -> CreateDepositResponse:
    # clean and validate
    try:
        user = UserModel.objects.get(pk=user_id)
    except UserModel.DoesNotExist, ValueError:
        message = "Du har ikke valgt hvem som sette inn penger."
        return FormErrors(
            message=message,
            fields=[FieldError(field="user_id", message=message)],
        )
    if amount <= 0:
        message = "Du har ikke valgt beløp som skal settes inn."
        return FormErrors(
            message=message,
            fields=[FieldError(field="amount", message=message)],
        )
    # 1337 is special <3
    if amount + user.profile.balance > settings.BBS_SALDO_MAX and amount + user.profile.balance != 1337:  # noqa: PLR2004
        return AboveMaxSaldo(
            message="Du prøver å sette inn for mye penger",
            max_saldo=settings.BBS_SALDO_MAX,
            above=float(amount + user.profile.balance - settings.BBS_SALDO_MAX),
        )

    trans = models.Transaction.objects.create(user=user, amount=amount)
    profile = trans.user.profile
    profile.balance += trans.amount
    profile.save()

    return CreateDepositSuccess(transaction=trans)


@strawberry.type
class ShopMutations:
    create_order = create_order
    create_deposit = create_deposit
