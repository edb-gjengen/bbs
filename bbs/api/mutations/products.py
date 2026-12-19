import binascii
from base64 import b64decode
from decimal import Decimal
from typing import Annotated

import strawberry
from django import forms
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import transaction
from django.utils.text import slugify
from django_countries import countries

from bbs import models
from bbs.api.errors import FieldError, FormErrors
from bbs.api.types.shop import MenuGroup, Product, ProductType

MAX_PRICE = Decimal(10_000)
MAX_VOLUME = Decimal(100)
MAX_ALCOHOL = Decimal(100)
# In base64. The frontend makes pictures smaller than this before sending them
MAX_IMAGE_LENGTH = 1_500_000
IMAGE_EXTENSIONS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}

SCANNED = "Ble en strekkode skannet inn i feltet?"


@strawberry.input
class ProductInput:
    name: str
    sale_price_int: Decimal
    sale_price_ext: Decimal
    product_type: ProductType | None = None
    menu_group: MenuGroup | None = None
    volume_liter: Decimal | None = None
    alcohol_percent: Decimal | None = None
    country: str = strawberry.field(default="", description="ISO 3166-1 code, or empty if it isn't known.")
    barcode: str = ""
    image: str = strawberry.field(default="", description="A JPEG, PNG or WebP file, in base64.")
    always_in_stock: bool = strawberry.field(
        default=False, description="For what is poured, like shots. It is for sale at once, and never sells out."
    )


@strawberry.type
class CreateProductSuccess:
    product: Product


CreateProductResponse = Annotated[CreateProductSuccess | FormErrors, strawberry.union("CreateProductResponse")]


@strawberry.type
class UpdateProductSuccess:
    product: Product


@strawberry.type
class ProductNotFound:
    message: str = "Fant ikke varen. Den kan ha blitt slettet."


UpdateProductResponse = Annotated[
    UpdateProductSuccess | ProductNotFound | FormErrors, strawberry.union("UpdateProductResponse")
]


def _error(field: str, message: str) -> FormErrors:
    return FormErrors(message=message, fields=[FieldError(field=field, message=message)])


def _name_error(name: str, product_id: int | None = None) -> FormErrors | None:
    if not name:
        return _error("name", "Varen må ha et navn.")
    max_length = models.Product._meta.get_field("name").max_length  # noqa: SLF001
    if len(name) > max_length:
        return _error("name", f"Navnet kan ikke være lengre enn {max_length} tegn.")
    # Most likely sold out and hidden, so that someone thinks it has to be made again
    if existing := models.Product.objects.filter(name__iexact=name).exclude(pk=product_id).first():
        return _error("name", f"{existing.name} finnes allerede.")
    return None


def _number_error(data: ProductInput) -> FormErrors | None:
    for field, value, maximum, name in (
        ("sale_price_int", data.sale_price_int, MAX_PRICE, "Internprisen"),
        ("sale_price_ext", data.sale_price_ext, MAX_PRICE, "Eksternprisen"),
        ("volume_liter", data.volume_liter, MAX_VOLUME, "Volumet"),
        ("alcohol_percent", data.alcohol_percent, MAX_ALCOHOL, "Alkoholprosenten"),
    ):
        if value is None:
            continue
        if not value.is_finite():
            return _error(field, f"{name} må være et tall.")
        if value < 0:
            return _error(field, f"{name} kan ikke være negativ{'t' if name == 'Volumet' else ''}.")
        if value > maximum:
            return _error(field, f"{name} er for høy{'t' if name == 'Volumet' else ''}. {SCANNED}")
    return None


def _barcode_error(barcode: str, product_id: int | None = None) -> FormErrors | None:
    if len(barcode) > models.Product._meta.get_field("barcode").max_length:  # noqa: SLF001
        return _error("barcode", "Strekkoden er for lang.")
    if barcode and (owner := models.Product.objects.filter(barcode=barcode).exclude(pk=product_id).first()):
        return _error("barcode", f"Strekkoden hører allerede til {owner.name}.")
    return None


def _image_file(image: str, name: str) -> ContentFile:
    """The picture as a file to save. Raises ValidationError if it isn't one."""
    if len(image) > MAX_IMAGE_LENGTH:
        message = "Bildet er for stort."
        raise ValidationError(message)
    message = "Bildet kan ikke brukes. Prøv et annet, helst JPEG eller PNG."
    try:
        file = ContentFile(b64decode(image, validate=True), name="image")
        # Opens it, so that nothing but a picture is saved and served
        extension = IMAGE_EXTENSIONS[forms.ImageField().to_python(file).image.format]
    except (binascii.Error, KeyError, ValidationError) as error:
        raise ValidationError(message) from error
    file.name = f"{slugify(name) or 'vare'}.{extension}"
    return file


def _checked(data: ProductInput, product_id: int | None = None) -> tuple[dict, FormErrors | None]:
    """The product's fields from the form, or the first thing wrong with it."""
    name = " ".join(data.name.split())
    barcode = models.normalize_scan(data.barcode)
    if error := _name_error(name, product_id) or _number_error(data) or _barcode_error(barcode, product_id):
        return {}, error
    if data.country and data.country not in countries:
        return {}, _error("country", "Velg et land fra listen.")
    fields = {
        "name": name,
        "sale_price_int": round(data.sale_price_int, models.PRICE_DECIMAL_PLACES),
        "sale_price_ext": round(data.sale_price_ext, models.PRICE_DECIMAL_PLACES),
        "product_type": data.product_type.value if data.product_type else "",
        "menu_group": data.menu_group.value if data.menu_group else "",
        "volume_liter": data.volume_liter and round(data.volume_liter, models.VOLUME_DECIMAL_PLACES),
        "alcohol_percent": data.alcohol_percent and round(data.alcohol_percent, models.ALCOHOL_DECIMAL_PLACES),
        "country": data.country,
        "barcode": barcode,
        "always_in_stock": data.always_in_stock,
    }
    if data.image:
        try:
            fields["image"] = _image_file(data.image, name)
        except ValidationError as error:
            return {}, _error("image", error.message)
    return fields, None


@strawberry.mutation(
    description="Create a product. It isn't for sale until there is some in stock, "
    "which an inventory transaction sees to, unless it is always in stock."
)
@transaction.atomic
def create_product(data: ProductInput) -> CreateProductResponse:
    fields, error = _checked(data)
    if error:
        return error
    product = models.Product.objects.create(**fields, active=data.always_in_stock)
    return CreateProductSuccess(product=product)


@strawberry.mutation(
    description="Change a product. Its stock changes only by inventory transactions and sales. "
    "The picture stays unless a new one is given or remove_image is set."
)
@transaction.atomic
def update_product(
    id: strawberry.ID,  # noqa: A002
    data: ProductInput,
    active: Annotated[bool, strawberry.argument(description="Whether it is for sale.")],
    remove_image: bool = False,  # noqa: FBT001
) -> UpdateProductResponse:
    product = models.Product.objects.select_for_update().filter(pk=id).first()
    if not product:
        return ProductNotFound()
    fields, error = _checked(data, product.pk)
    if error:
        return error
    if remove_image and "image" not in fields:
        fields["image"] = ""
    for field, value in fields.items():
        setattr(product, field, value)
    product.active = active
    product.save()
    return UpdateProductSuccess(product=product)


@strawberry.type
class ProductsMutations:
    create_product = create_product
    update_product = update_product
