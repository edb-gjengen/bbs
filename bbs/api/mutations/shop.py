from decimal import Decimal
from typing import Annotated, Union
from uuid import UUID

import strawberry
from django.contrib.auth import get_user_model
from django.db import transaction
from strawberry import ID

from bbs import models
from bbs.api.errors import Error, FieldError, FormErrors
from bbs.api.types.inventory import Transaction
from bbs.api.types.shop import DepositMethod, Order, PaymentMethod

UserModel = get_user_model()

# More than anyone buys at once, and few enough that the sum can be stored
MAX_UNITS = 1000
MAX_ORDER_SUM = Decimal(10) ** (models.PRICE_MAX_DIGITS - models.PRICE_DECIMAL_PLACES)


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


@strawberry.type(
    description="The request ID was used before, for something else. That went through, and nothing more was registered."
)
class AlreadyRegistered(Error):  # noqa: N818
    pass


def _already_registered(what: str) -> AlreadyRegistered:
    return AlreadyRegistered(message=f"Forrige forsøk gikk gjennom likevel: {what}. Registrer bare det som mangler.")


CreateOrderResponse = Annotated[
    Union[CreateOrderSuccess, InsufficientFunds, AlreadyRegistered, FormErrors],  # noqa: UP007
    strawberry.union("CreateOrderResponse"),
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


def _priced_lines(order_lines: list[OrderLineInput], user):
    """The order lines at the buyer's prices, with what they cost in all and what their bonger cover."""
    if not order_lines:
        raise _Refused("order_lines", "Du har ikke valgt hva du skal kjøpe.")
    if len({line.product_id for line in order_lines}) < len(order_lines):
        raise _Refused("order_lines", "Samme vare kan bare stå én gang i en ordre.")
    bong_value = Decimal(models.BarSettings.current().bong_value)
    internal = models.pays_internal_prices(user)
    lines = []
    total = bong_sum = Decimal(0)
    for line in order_lines:
        if line.amount <= 0:
            raise _Refused("order_lines", "Antallet må være minst 1.")
        if line.amount > MAX_UNITS:
            raise _Refused("order_lines", f"Det går ikke an å kjøpe mer enn {MAX_UNITS} av en vare om gangen.")
        if not 0 <= line.bonger <= line.amount:
            raise _Refused("order_lines", "Det kan ikke være flere bonger enn varer.")
        try:
            product = models.Product.objects.get(pk=line.product_id)
        except models.Product.DoesNotExist, ValueError:
            raise _Refused("order_lines", "En av varene finnes ikke.") from None
        price = product.sale_price_int if internal else product.sale_price_ext
        lines.append(models.OrderLine(product=product, amount=line.amount, unit_price=price, bonger=line.bonger))
        total += line.amount * price
        bong_sum += line.bonger * min(price, bong_value)
    if total >= MAX_ORDER_SUM:
        raise _Refused("order_lines", "Summen er for høy.")
    return lines, total, bong_sum


def _check_expected(expected_sum: Decimal | None, to_pay: Decimal):
    if expected_sum is not None and expected_sum != to_pay:
        raise _Refused("expected_sum", "En pris er endret. Se over summen og prøv igjen.")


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


def _check_vipps_minimum(amount: Decimal, field: str):
    minimum = models.BarSettings.current().vipps_minimum
    if amount < minimum:
        raise _Refused(field, f"Vipps må være minst {minimum} kr. Betal kontant i stedet.")


def _vipps_recipient(recipient_id: ID | None):
    """The person whose Vipps got the money: one of those set up to take Vipps in the kasse."""
    if not recipient_id:
        raise _Refused("vipps_recipient_id", "Velg hvem som fikk pengene på Vipps.")
    try:
        return UserModel.objects.get(pk=recipient_id, profile__vipps_recipient=True)
    except UserModel.DoesNotExist, ValueError:
        raise _Refused("vipps_recipient_id", "Den personen tar ikke imot Vipps i kassa.") from None


def _is_same_order(
    order: models.Order,
    customer_id: ID,
    order_lines: list[OrderLineInput],
    is_external: bool,  # noqa: FBT001
    requested: PaymentMethod | None,
) -> bool:
    if is_external != (order.customer_id is None) or not (is_external or str(order.customer_id) == customer_id):
        return False
    default = models.PaymentMethod.KONTANT if is_external else models.PaymentMethod.SALDO
    method = models.PaymentMethod(requested.value) if requested else default
    # An order that bonger covered all of was registered as paid with them, whatever was asked for
    if order.payment_method not in (method, models.PaymentMethod.BONG):
        return False
    return {(str(line.product_id), line.amount, line.bonger) for line in order.orderlines.all()} == {
        (str(line.product_id), line.amount, line.bonger) for line in order_lines
    }


@strawberry.mutation
@transaction.atomic
def create_order(  # noqa: PLR0913, PLR0917
    customer_id: ID,
    order_lines: list[OrderLineInput],
    is_external: bool = False,  # noqa: FBT001
    payment_method: PaymentMethod | None = None,
    request_id: UUID | None = None,
    expected_sum: Decimal | None = None,
    vipps_recipient_id: ID | None = None,
) -> CreateOrderResponse:
    """
    Sells the order lines, at external prices unless the buyer is an admin or superuser. A person pays from their
    balance by default, and Ekstern in cash; both can pay in cash or by Vipps instead. Bonger pay for single units,
    each up to the bong value, and the rest is paid by the payment method. Vipps needs the person whose Vipps got
    the money, and at least the Vipps minimum.

    With a request ID, the same order can safely be sent again when no answer came: it is only registered once.

    The expected sum is what the buyer was told is left to pay after bonger. If a price has changed since, so that
    it is something else, nothing is sold.
    """
    if request_id and (earlier := models.Order.objects.filter(request_id=request_id).first()):
        if _is_same_order(earlier, customer_id, order_lines, is_external, payment_method):
            return CreateOrderSuccess(order=earlier)
        who = earlier.customer.first_name if earlier.customer else models.EXTERNAL_USER
        what = ", ".join(f"{line.amount} {line.product.name}" for line in earlier.orderlines.all())
        return _already_registered(f"{who} kjøpte {what}")

    try:
        user = _customer(customer_id, is_external)
        lines, total, bong_sum = _priced_lines(order_lines, user)
        to_pay = total - bong_sum
        _check_expected(expected_sum, to_pay)
        method = _payment_method(payment_method, user, to_pay, bong_sum)
        vipps_recipient = None
        if method == models.PaymentMethod.VIPPS:
            _check_vipps_minimum(to_pay, "payment_method")
            vipps_recipient = _vipps_recipient(vipps_recipient_id)
    except _Refused as refused:
        return refused.errors

    if method == models.PaymentMethod.SALDO and user.profile.balance < to_pay:
        return InsufficientFunds(
            message="Du har ikke nok penger på bok.",
            amount_lacking=float(abs(to_pay - user.profile.balance)),
        )

    for line in lines:
        line.product.adjust_inventory(-line.amount)
    order = models.Order.objects.create(
        customer=user,
        order_sum=to_pay,
        payment_method=method,
        bong_sum=bong_sum,
        vipps_recipient=vipps_recipient,
        request_id=request_id,
    )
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
    Union[CreateDepositSuccess, AboveMaxSaldo, AlreadyRegistered, FormErrors],  # noqa: UP007
    strawberry.union("CreateDepositResponse"),
]


@strawberry.mutation
@transaction.atomic
def create_deposit(  # noqa: PLR0911  # one for each way it can be refused
    user_id: ID,
    amount: int,
    request_id: UUID | None = None,
    payment_method: DepositMethod | None = None,
    vipps_recipient_id: ID | None = None,
) -> CreateDepositResponse:
    """
    Puts money on someone's balance, paid in cash or by Vipps. Vipps needs the person whose Vipps got the money,
    and at least the Vipps minimum.
    Without a payment method, how it was paid isn't recorded.

    With a request ID, the same deposit can safely be sent again when no answer came: it is only registered once.
    """
    if request_id and (earlier := models.Transaction.objects.filter(request_id=request_id).first()):
        if str(earlier.user_id) == user_id and earlier.amount == amount:
            return CreateDepositSuccess(transaction=earlier)
        return _already_registered(f"{earlier.user.first_name} satte inn {earlier.amount:.0f} kr")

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
    vipps_recipient = None
    if payment_method == DepositMethod.VIPPS:
        try:
            _check_vipps_minimum(Decimal(amount), "amount")
            vipps_recipient = _vipps_recipient(vipps_recipient_id)
        except _Refused as refused:
            return refused.errors
    # 1337 is special <3
    saldo_max = models.BarSettings.current().saldo_max
    if amount + user.profile.balance > saldo_max and amount + user.profile.balance != 1337:  # noqa: PLR2004
        return AboveMaxSaldo(
            message="Du prøver å sette inn for mye penger",
            max_saldo=saldo_max,
            above=float(amount + user.profile.balance - saldo_max),
        )

    trans = models.Transaction.objects.create(
        user=user,
        amount=amount,
        payment_method=payment_method.value if payment_method else "",
        vipps_recipient=vipps_recipient,
        request_id=request_id,
    )
    profile = trans.user.profile
    profile.balance += trans.amount
    profile.save()

    return CreateDepositSuccess(transaction=trans)


@strawberry.type
class ShopMutations:
    create_order = create_order
    create_deposit = create_deposit
