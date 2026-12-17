from datetime import date
from decimal import Decimal
from typing import Annotated

import strawberry
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from strawberry import ID

from bbs import models
from bbs.api.errors import FieldError, FormErrors
from bbs.api.types.inventory import InventoryTransaction
from bbs.api.types.shop import Product

MAX_UNITS = 100_000
# What there is room for in the database
MAX_UNIT_PRICE = Decimal(10) ** (models.MAX_DIGITS - models.PURCHASE_DECIMAL_PLACES)
MAX_PACK_SIZE = 10_000


@strawberry.input
class InventoryTransactionInput:
    product_id: ID
    amount: int = strawberry.field(description="Units, not packs.")
    unit_price: Decimal
    comment: str = ""
    pack_size: int = strawberry.field(default=1, description="How many units came in each pack, 1 if bought singly.")
    registered_by_id: ID = strawberry.field(
        description="The person registering it. The app has no login, so they choose themselves."
    )
    bought_by_id: ID | None = strawberry.field(
        default=None, description="The person who bought it, by default the one registering it."
    )
    bought_on: date | None = strawberry.field(default=None, description="The day it was bought, by default today.")


@strawberry.type
class CreateInventoryTransactionSuccess:
    inventory_transaction: InventoryTransaction


CreateInventoryTransactionResponse = Annotated[
    CreateInventoryTransactionSuccess | FormErrors,
    strawberry.union("CreateInventoryTransactionResponse"),
]


def _number_error(data: InventoryTransactionInput) -> FormErrors | None:
    """What is wrong with the numbers. A barcode scanned into a field makes a very large one."""
    field = message = None
    if data.pack_size < 1:
        field, message = "pack_size", "En pakke må ha minst én enhet."
    elif data.pack_size > MAX_PACK_SIZE:
        field, message = "pack_size", "Så store pakker finnes ikke. Ble en strekkode skannet inn i feltet?"
    elif abs(data.amount) > MAX_UNITS:
        field, message = "amount", "Antallet er for høyt. Ble en strekkode skannet inn i feltet?"
    elif not data.unit_price.is_finite():
        field, message = "unit_price", "Prisen må være et tall."
    elif data.unit_price < 0:
        field, message = "unit_price", "Prisen kan ikke være negativ."
    elif data.unit_price >= MAX_UNIT_PRICE:
        field, message = "unit_price", "Prisen er for høy. Ble en strekkode skannet inn i feltet?"
    return FormErrors(message=message, fields=[FieldError(field=field, message=message)]) if field else None


@strawberry.mutation
@transaction.atomic
def create_inventory_transaction(
    data: InventoryTransactionInput,
) -> CreateInventoryTransactionResponse:
    try:
        product = models.Product.objects.get(pk=data.product_id)
    except models.Product.DoesNotExist, ValueError:
        message = "Velg et produkt."
        return FormErrors(message=message, fields=[FieldError(field="product_id", message=message)])

    if error := _number_error(data):
        return error

    people = get_user_model().objects.filter(profile__isnull=False)
    try:
        registered_by = people.get(pk=data.registered_by_id)
    except get_user_model().DoesNotExist, ValueError:
        message = "Velg hvem du er."
        return FormErrors(message=message, fields=[FieldError(field="registered_by_id", message=message)])

    bought_by = registered_by
    if data.bought_by_id is not None:
        try:
            bought_by = people.get(pk=data.bought_by_id)
        except get_user_model().DoesNotExist, ValueError:
            message = "Velg hvem som kjøpte varene."
            return FormErrors(message=message, fields=[FieldError(field="bought_by_id", message=message)])

    today = timezone.localdate()
    if data.bought_on and data.bought_on > today:
        message = "Kjøpsdatoen kan ikke være i fremtiden."
        return FormErrors(message=message, fields=[FieldError(field="bought_on", message=message)])

    product.adjust_inventory(data.amount)
    inventory_transaction = models.InventoryTransaction.objects.create(
        user=registered_by,
        bought_by=bought_by,
        bought_on=data.bought_on or today,
        product=product,
        amount=data.amount,
        unit_price=data.unit_price,
        pack_size=data.pack_size,
        comment=data.comment,
    )
    return CreateInventoryTransactionSuccess(inventory_transaction=inventory_transaction)


@strawberry.type
class SetProductBarcodeSuccess:
    product: Product
    # The product that had this barcode before, now without it
    previous_product: Product | None = None


SetProductBarcodeResponse = Annotated[
    SetProductBarcodeSuccess | FormErrors,
    strawberry.union("SetProductBarcodeResponse"),
]


@strawberry.mutation(description="Give a product a barcode, or remove it with an empty barcode.")
@transaction.atomic
def set_product_barcode(
    product_id: ID,
    barcode: str,
    replace: bool = False,  # noqa: FBT001
) -> SetProductBarcodeResponse:
    def error(field: str, message: str) -> FormErrors:
        return FormErrors(message=message, fields=[FieldError(field=field, message=message)])

    try:
        product = models.Product.objects.select_for_update().get(pk=product_id)
    except models.Product.DoesNotExist, ValueError:
        return error("product_id", "Velg en vare.")

    barcode = models.normalize_scan(barcode)
    previous = None
    if barcode:
        previous = models.Product.objects.filter(barcode=barcode).exclude(pk=product.pk).first()
        if previous and not replace:
            return error("barcode", f"Strekkoden hører allerede til {previous.name}.")
        if previous:
            previous.barcode = ""
            previous.save(update_fields=["barcode", "updated"])

    product.barcode = barcode
    product.save(update_fields=["barcode", "updated"])
    return SetProductBarcodeSuccess(product=product, previous_product=previous)


@strawberry.type
class InventoryMutations:
    create_inventory_transaction = create_inventory_transaction
    set_product_barcode = set_product_barcode
