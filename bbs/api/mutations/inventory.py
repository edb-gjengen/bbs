from decimal import Decimal
from typing import Annotated

import strawberry
from django.db import transaction
from strawberry import ID, Info

from bbs import models
from bbs.api.errors import FieldError, FormErrors
from bbs.api.permissions import is_staff
from bbs.api.types.inventory import InventoryTransaction
from bbs.api.types.shop import Product


@strawberry.input
class InventoryTransactionInput:
    product_id: ID
    amount: int = strawberry.field(description="Units, not packs.")
    unit_price: Decimal
    comment: str = ""
    pack_size: int = strawberry.field(default=1, description="How many units came in each pack, 1 if bought singly.")


@strawberry.type
class CreateInventoryTransactionSuccess:
    inventory_transaction: InventoryTransaction


CreateInventoryTransactionResponse = Annotated[
    CreateInventoryTransactionSuccess | FormErrors,
    strawberry.union("CreateInventoryTransactionResponse"),
]


@strawberry.mutation
@transaction.atomic
def create_inventory_transaction(
    info: Info,
    data: InventoryTransactionInput,
) -> CreateInventoryTransactionResponse:
    user = info.context.request.user
    if not user.is_authenticated:
        message = "Logg inn for å registrere varetransaksjoner."
        return FormErrors(message=message, fields=[FieldError(field="user", message=message)])

    try:
        product = models.Product.objects.get(pk=data.product_id)
    except models.Product.DoesNotExist, ValueError:
        message = "Velg et produkt."
        return FormErrors(message=message, fields=[FieldError(field="product_id", message=message)])

    if data.pack_size < 1:
        message = "En pakke må ha minst én enhet."
        return FormErrors(message=message, fields=[FieldError(field="pack_size", message=message)])

    product.adjust_inventory(data.amount)
    inventory_transaction = models.InventoryTransaction.objects.create(
        user=user,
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


@strawberry.mutation(description="Give a product a barcode, or remove it with an empty barcode. Staff only.")
@transaction.atomic
def set_product_barcode(
    info: Info,
    product_id: ID,
    barcode: str,
    replace: bool = False,  # noqa: FBT001
) -> SetProductBarcodeResponse:
    def error(field: str, message: str) -> FormErrors:
        return FormErrors(message=message, fields=[FieldError(field=field, message=message)])

    if not is_staff(info):
        return error("user", "Logg inn som administrator for å endre strekkoder.")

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
