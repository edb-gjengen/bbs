import io
from base64 import b64encode

import pytest
from PIL import Image
from strawberry.django.test import GraphQLTestClient

from bbs.models import Product

CREATE = """
mutation ($data: ProductInput!) {
  createProduct(data: $data) {
    __typename
    ... on CreateProductSuccess { product { id name imageUrl active country { code } } }
    ... on FormErrors { message fields { field } }
  }
}
"""

BASIC = {"name": "Nøgne Ø IPA", "salePriceInt": "24.95", "salePriceExt": "40"}


@pytest.fixture(autouse=True)
def media_root(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


@pytest.fixture
def create(client, db):  # noqa: ARG001
    def _create(**fields):
        return GraphQLTestClient(client).query(CREATE, {"data": BASIC | fields}).data["createProduct"]

    return _create


def picture(image_format: str) -> str:
    file = io.BytesIO()
    Image.new("RGB", (4, 3), "red").save(file, image_format)
    return b64encode(file.getvalue()).decode()


def test_create_product(create, media_root):
    result = create(
        name="  Nøgne Ø   IPA ",
        productType="FLASKE",
        menuGroup="OL",
        volumeLiter="0.275",
        alcoholPercent="4.7",
        country="NO",
        barcode="7044-6100",
        image=picture("WEBP"),
    )
    assert result["__typename"] == "CreateProductSuccess"
    product = Product.objects.get()
    assert (product.name, product.barcode, product.product_type) == ("Nøgne Ø IPA", "70446100", "flaske")
    assert product.menu_group == "ol"
    assert (str(product.sale_price_int), str(product.sale_price_ext)) == ("24.95", "40.00")
    assert (str(product.volume_liter), str(product.alcohol_percent), product.country.code) == ("0.275", "4.7", "NO")
    # Until there is some in stock
    assert (product.inventory_amount, product.active) == (0, False)
    assert result["product"]["imageUrl"] == "/media/products/ngne-ipa.webp"
    assert (media_root / "products" / "ngne-ipa.webp").exists()


def test_what_is_always_in_stock_is_for_sale_at_once(create):
    assert create(alwaysInStock=True)["product"]["active"]
    product = Product.objects.get()
    assert (product.always_in_stock, product.active) == (True, True)


def test_only_the_name_and_prices_are_needed(create):
    assert create()["product"] == {
        "id": str(Product.objects.get().pk),
        "name": "Nøgne Ø IPA",
        "imageUrl": "",
        "active": False,
        "country": None,
    }


@pytest.mark.parametrize(
    ("fields", "field"),
    [
        ({"name": " "}, "name"),
        ({"name": "x" * 65}, "name"),
        ({"name": "BORG"}, "name"),
        ({"salePriceInt": "-1"}, "sale_price_int"),
        ({"salePriceInt": "NaN"}, "sale_price_int"),
        ({"salePriceExt": "7044610012345"}, "sale_price_ext"),
        ({"volumeLiter": "330"}, "volume_liter"),
        ({"alcoholPercent": "101"}, "alcohol_percent"),
        ({"country": "XX"}, "country"),
        ({"barcode": "12 34"}, "barcode"),
        ({"barcode": "1" * 65}, "barcode"),
        ({"image": "not base64"}, "image"),
        ({"image": b64encode(b"<script>alert(1)</script>").decode()}, "image"),
        ({"image": picture("GIF")}, "image"),
        ({"image": "A" * 1_500_001}, "image"),
    ],
)
def test_refused_products(create, product, fields, field):
    product.barcode = "1234"
    product.save()
    result = create(**fields)
    assert result["__typename"] == "FormErrors"
    assert [error["field"] for error in result["fields"]] == [field]
    assert Product.objects.count() == 1


def test_products_are_created_without_a_login(client, db):  # noqa: ARG001
    result = GraphQLTestClient(client).query(CREATE, {"data": BASIC}).data["createProduct"]
    assert result["__typename"] == "CreateProductSuccess"
    assert Product.objects.exists()


def test_countries(client, db):  # noqa: ARG001
    countries = GraphQLTestClient(client).query("{ countries { code name flag } }").data["countries"]
    assert len(countries) > 200
    assert {"code": "NO", "name": "Norge", "flag": "🇳🇴"} in countries


UPDATE = """
mutation ($id: ID!, $data: ProductInput!, $active: Boolean!, $removeImage: Boolean = false) {
  updateProduct(id: $id, data: $data, active: $active, removeImage: $removeImage) {
    __typename
    ... on UpdateProductSuccess { product { id name imageUrl active } }
    ... on ProductNotFound { message }
    ... on FormErrors { message fields { field } }
  }
}
"""


@pytest.fixture
def update(client, db):  # noqa: ARG001
    def _update(product_id, active=True, remove_image=False, **fields):
        variables = {"id": product_id, "data": BASIC | fields, "active": active, "removeImage": remove_image}
        return GraphQLTestClient(client).query(UPDATE, variables).data["updateProduct"]

    return _update


def test_update_product(update, product, media_root):
    product.inventory_amount = 12
    product.barcode = "1234"
    product.save()
    result = update(
        product.pk,
        active=False,
        name=" Borg  Pils ",
        productType="BOKS",
        menuGroup="OL",
        volumeLiter="0.5",
        alcoholPercent="4.5",
        country="NO",
        barcode="1234",
        image=picture("PNG"),
    )
    assert result["__typename"] == "UpdateProductSuccess"
    product.refresh_from_db()
    assert (product.name, product.barcode, product.product_type, product.menu_group) == (
        "Borg Pils",
        "1234",
        "boks",
        "ol",
    )
    assert (str(product.sale_price_int), str(product.sale_price_ext)) == ("24.95", "40.00")
    assert (str(product.volume_liter), str(product.alcohol_percent), product.country.code) == ("0.500", "4.5", "NO")
    # Only inventory transactions and sales change the stock
    assert (product.inventory_amount, product.active) == (12, False)
    assert result["product"]["imageUrl"] == "/media/products/borg-pils.png"
    assert (media_root / "products" / "borg-pils.png").exists()


def test_the_picture_stays_unless_changed_or_removed(update, product):
    update(product.pk, image=picture("PNG"))
    assert update(product.pk)["product"]["imageUrl"].endswith(".png")
    assert update(product.pk, remove_image=True)["product"]["imageUrl"] == ""


def test_a_product_keeps_its_own_name_with_other_case(update, product):
    assert update(product.pk, name="BORG")["product"]["name"] == "BORG"


def test_an_updated_product_cant_take_anothers_name_or_barcode(update, product):
    other = Product.objects.create(name="Nøgne Ø IPA", sale_price_ext=40, sale_price_int=30, barcode="5678")
    assert [error["field"] for error in update(product.pk)["fields"]] == ["name"]
    assert [error["field"] for error in update(product.pk, name="Borg", barcode="5678")["fields"]] == ["barcode"]
    product.refresh_from_db()
    other.refresh_from_db()
    assert (product.name, product.barcode, other.barcode) == ("borg", "", "5678")


def test_refused_updates_change_nothing(update, product):
    assert update(product.pk, name="Borg", salePriceExt="-1")["__typename"] == "FormErrors"
    product.refresh_from_db()
    assert (product.name, str(product.sale_price_ext)) == ("borg", "35.00")


def test_updating_a_deleted_product(update, db):  # noqa: ARG001
    assert update(999)["__typename"] == "ProductNotFound"
