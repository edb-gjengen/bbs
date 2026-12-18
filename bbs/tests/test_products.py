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
