import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import Client
from PIL import Image
from strawberry.django.test import GraphQLTestClient

from bbs.management.commands.seed_demo_data import (
    BEERS,
    DEMO_PHOTO_DIR,
    DEMO_PHOTOS,
    DEMO_PRODUCTS,
    demo_barcode,
    demo_card_uid,
    ean13,
)
from bbs.models import Card, InventoryTransaction, Order, Product, Transaction, UserProfile

DEMO_PRODUCT_NAMES = [name for name, *_ in DEMO_PRODUCTS]


@pytest.fixture(autouse=True)
def media_root(settings, tmp_path):
    """The seeded product pictures go to a temporary folder, not the project's media."""
    settings.MEDIA_ROOT = tmp_path
    return tmp_path


@pytest.mark.django_db
def test_seed_demo_data_is_repeatable():
    call_command("seed_demo_data")
    call_command("seed_demo_data")

    assert get_user_model().objects.filter(username__startswith="demo-").count() == 9
    assert Product.objects.filter(name__in=DEMO_PRODUCT_NAMES).count() == 6
    assert Order.objects.count() == 11
    assert Transaction.objects.count() == 9
    assert InventoryTransaction.objects.count() == 6
    assert sum(product.inventory_amount for product in Product.objects.filter(name__in=DEMO_PRODUCT_NAMES)) == 155
    assert all(profile.balance >= 0 for profile in UserProfile.objects.all())
    assert all("pravatar.cc" in profile.image for profile in UserProfile.objects.all())


@pytest.mark.django_db
def test_demo_data_is_available_when_an_admin_has_no_profile():
    user_model = get_user_model()
    user_model.objects.create_superuser(username="admin", email="admin@example.test", password="password")
    call_command("seed_demo_data")

    gql_client = GraphQLTestClient(Client())
    result = gql_client.query(
        """
        {
          allProducts(filters: {active: true}) { name }
          allUsers { firstName lastName profile { balance } }
        }
        """
    )

    assert not result.errors
    assert result.data
    assert len(result.data["allProducts"]) == 6
    assert len(result.data["allUsers"]) == 9

    ada = user_model.objects.get(username="demo-ada")
    detail_result = gql_client.query(
        """
        query UserDetail($userId: ID!) {
          user(userId: $userId) {
            firstName
            profile {
              balance
              lastPurchaseDate
              orderSumTotal
              topMonths { period sum count }
              productOrderStats { productName data { x y } }
            }
          }
        }
        """,
        variables={"userId": str(ada.pk)},
    )

    assert not detail_result.errors
    assert detail_result.data["user"]["profile"]["topMonths"]
    assert isinstance(detail_result.data["user"]["profile"]["topMonths"][0]["sum"], float)


@pytest.mark.django_db
def test_seed_demo_data_random_size_adds_consistent_data():
    call_command("seed_demo_data", size="small", seed=1, users=5, orders=30)

    random_users = get_user_model().objects.exclude(username__startswith="demo-")
    assert random_users.count() == 5
    assert Order.objects.count() == 11 + 30
    for user in random_users:
        deposits = sum(t.amount for t in Transaction.objects.filter(user=user))
        purchases = sum(o.order_sum for o in Order.objects.filter(customer=user))
        assert user.profile.balance == deposits - purchases
        assert user.profile.balance >= 0
    assert all(product.inventory_amount >= 0 for product in Product.objects.all())


@pytest.mark.django_db
def test_seed_demo_data_random_size_can_run_twice():
    call_command("seed_demo_data", size="small", seed=1, users=5, orders=5)
    call_command("seed_demo_data", size="small", seed=1, users=5, orders=5)

    assert get_user_model().objects.exclude(username__startswith="demo-").count() == 10


@pytest.mark.django_db
def test_seed_demo_data_adds_barcodes_and_cards():
    call_command("seed_demo_data")
    call_command("seed_demo_data")

    barcodes = list(Product.objects.exclude(barcode="").values_list("barcode", flat=True))
    assert len(barcodes) == 6
    assert all(code.startswith("2000000") and len(code) == 13 for code in barcodes)
    assert Product.objects.get(name="Frydenlund Fatøl").barcode == demo_barcode(0)
    assert Card.objects.filter(label="Demokort").count() == 9
    assert Card.objects.get(uid=demo_card_uid(0)).user.username == "demo-ada"


@pytest.mark.django_db
def test_seed_demo_data_keeps_barcodes_and_cards_set_by_hand():
    call_command("seed_demo_data")
    product = Product.objects.get(name="Frydenlund Fatøl")
    product.barcode = "7037120018601"
    product.save()
    Card.objects.filter(uid=demo_card_uid(1)).update(label="Mitt kort")

    call_command("seed_demo_data")

    product.refresh_from_db()
    assert product.barcode == "7037120018601"
    assert Card.objects.get(uid=demo_card_uid(1)).label == "Mitt kort"


@pytest.mark.django_db
def test_seed_demo_data_with_size_gives_every_beer_a_barcode():
    call_command("seed_demo_data", size="small", seed=1, users=2, orders=2)
    assert Product.objects.filter(barcode="").count() == 0
    assert Product.objects.count() == len(BEERS)


def test_ean13_check_digit():
    # A real EAN-13 (Isbjørn Lite), to check the formula
    assert ean13("703712001860") == "7037120018601"
    assert demo_barcode(0) == ean13("200000000001")


@pytest.mark.django_db
def test_seed_demo_data_adds_product_photos(media_root):
    call_command("seed_demo_data")
    call_command("seed_demo_data")

    products = Product.objects.filter(name__in=DEMO_PRODUCT_NAMES)
    assert all(product.image for product in products)
    assert len(list((media_root / "products").iterdir())) == 6
    with Image.open(products.get(name="Frydenlund Fatøl").image.path) as photo:
        assert photo.size == (480, 360)


@pytest.mark.django_db
def test_seed_demo_data_keeps_pictures_set_by_hand():
    product = Product.objects.create(name="Aass Bayer", sale_price_int=28, sale_price_ext=38, image="products/mine.jpg")
    call_command("seed_demo_data")
    product.refresh_from_db()
    assert product.image.name == "products/mine.jpg"


def test_every_demo_beer_has_a_credited_photo():
    credit_list = (DEMO_PHOTO_DIR / "CREDITS.md").read_text()
    assert set(DEMO_PHOTOS) == {name for name, *_ in BEERS}
    for photo in set(DEMO_PHOTOS.values()):
        assert (DEMO_PHOTO_DIR / f"{photo}.jpg").is_file()
        assert f"| {photo}.jpg |" in credit_list


@pytest.mark.django_db
def test_seed_demo_data_sets_countries_but_keeps_ones_set_by_hand():
    Product.objects.create(name="Aass Bayer", sale_price_int=28, sale_price_ext=38, country="DE")
    call_command("seed_demo_data", size="small", seed=1, users=2, orders=2)

    countries = dict(Product.objects.values_list("name", "country"))
    assert countries["Aass Bayer"] == "DE"
    assert countries["Tuborg Grønn"] == "DK"
    assert countries["Ringnes Pilsner"] == "NO"
