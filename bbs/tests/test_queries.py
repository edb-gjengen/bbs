import re
from datetime import datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from django.contrib.auth.models import User as DjangoUser
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from bbs.models import (
    BarSettings,
    InventoryTransaction,
    MenuGroup,
    Order,
    OrderLine,
    Product,
    ProductType,
    Transaction,
    UserProfile,
)

ALL_USERS = "query { allUsers { id firstName lastName } }"
USER = "query User($userId: ID!) { user(userId: $userId) { id firstName lastName } }"
USER_PROFILE = "query User($userId: ID!) { user(userId: $userId) { profile { balance topMonths { period count sum } productOrderStats { productName data { x y } } } } }"
ALL_PRODUCTS = "query { allProducts { id name } }"
ALL_ORDERS = "query { allOrders { id orderSum } }"
ORDER_LIST = "query { orderCount orderList { id orderSum } }"
ORDER_STATS = "query { orderStats { yearly { period count } monthly { period count } daily { period count } hourly { period count } } }"
PRODUCT_STATS = "query { productStats { productName data { x y } } }"
TRANSACTION_LIST = "query { transactionCount transactionList { id amount } }"


def test_user(user, gql_client):
    res = gql_client.query(USER, {"userId": str(user.id)})
    assert not res.errors
    assert res.data["user"]["id"] == str(user.id)


def test_all_users(user, gql_client):  # noqa: ARG001
    res = gql_client.query(ALL_USERS)
    assert not res.errors
    assert len(res.data["allUsers"]) == 1


def test_all_products(product, gql_client):  # noqa: ARG001
    res = gql_client.query(ALL_PRODUCTS)
    assert not res.errors
    assert len(res.data["allProducts"]) == 1


def test_all_orders(order, gql_client):  # noqa: ARG001
    res = gql_client.query(ALL_ORDERS)
    assert not res.errors
    assert len(res.data["allOrders"]) == 1


def test_order_list(order, gql_client):  # noqa: ARG001
    res = gql_client.query(ORDER_LIST)
    assert not res.errors
    assert len(res.data["orderList"]) == res.data["orderCount"] == 1


def test_order_stats(db, gql_client):  # noqa: ARG001
    res = gql_client.query(ORDER_STATS)
    assert not res.errors
    assert "daily" in res.data["orderStats"]


def test_product_stats(order, gql_client):  # noqa: ARG001
    res = gql_client.query(PRODUCT_STATS)
    assert not res.errors
    assert res.data["productStats"]


def test_transaction_list(transaction, gql_client):  # noqa: ARG001
    res = gql_client.query(TRANSACTION_LIST)
    assert not res.errors
    assert len(res.data["transactionList"]) == res.data["transactionCount"] == 1


def test_user_profile(user, gql_client):
    res = gql_client.query(USER_PROFILE, {"userId": str(user.id)})
    assert not res.errors
    assert res.data["user"]["profile"]["balance"] is not None


def test_saldo_max(gql_client, db):  # noqa: ARG001
    assert gql_client.query("query { saldoMax }").data["saldoMax"] == 5000
    BarSettings.objects.create(saldo_max=750)
    res = gql_client.query("query { saldoMax }")
    assert not res.errors
    assert res.data["saldoMax"] == 750


def test_product_country(product, gql_client):
    query = "{ allProducts { name country { code name flag } } }"
    assert gql_client.query(query).data["allProducts"] == [{"name": "borg", "country": None}]

    product.country = "DK"
    product.save()
    result = gql_client.query(query)
    assert not result.errors
    assert result.data["allProducts"] == [
        {"name": "borg", "country": {"code": "DK", "name": "Danmark", "flag": "\U0001f1e9\U0001f1f0"}}
    ]


def test_product_menu_fields(product, gql_client):
    query = "{ allProducts { name productType volumeLiter alcoholPercent } }"
    assert gql_client.query(query).data["allProducts"] == [
        {"name": "borg", "productType": None, "volumeLiter": None, "alcoholPercent": None}
    ]

    product.product_type = "flaske"
    product.volume_liter = "0.275"
    product.alcohol_percent = "4.7"
    product.save()
    result = gql_client.query(query)
    assert not result.errors
    [shown] = result.data["allProducts"]
    assert shown["productType"] == "FLASKE"
    assert float(shown["volumeLiter"]) == 0.275
    assert float(shown["alcoholPercent"]) == 4.7


def test_every_product_type_is_in_the_api(product, gql_client):
    for product_type in ProductType:
        product.product_type = product_type
        product.save()
        result = gql_client.query("{ allProducts { productType } }")
        assert not result.errors
        assert result.data["allProducts"] == [{"productType": product_type.name}]


def test_every_menu_group_is_in_the_api(product, gql_client):
    assert gql_client.query("{ allProducts { menuGroup } }").data["allProducts"] == [{"menuGroup": None}]
    for group in MenuGroup:
        product.menu_group = group
        product.save()
        result = gql_client.query("{ allProducts { menuGroup } }")
        assert result.data["allProducts"] == [{"menuGroup": group.name}]


STATS_BETWEEN = """
query Stats($start: Date, $end: Date) {
  productStats(start: $start, end: $end) { data { x y } }
  orderStats(start: $start, end: $end) { yearly { count } monthly { count } daily { count } hourly { count } }
  allProducts { userCounts(start: $start, end: $end) }
  allUsers { profile { orderSumTotal(start: $start, end: $end) } }
}
"""


@pytest.mark.parametrize(
    ("between", "days"),
    [
        ((None, None), [1, 2, 3]),
        (("2026-03-02", None), [2, 3]),
        ((None, "2026-03-02"), [1, 2]),
        (("2026-03-02", "2026-03-02"), [2]),
        (("2026-03-04", None), []),
    ],
)
def test_stats_between_two_days(user, product, gql_client, between, days):
    # At the very start and end of the days in Norway, so that a mistake with time zones shows
    for day, hour, minute in ((1, 23, 59), (2, 0, 0), (3, 0, 0)):
        order = Order.objects.create(customer=user, order_sum=10**day)
        OrderLine.objects.create(order=order, product=product, amount=day, unit_price=1)
        created = timezone.make_aware(datetime(2026, 3, day, hour, minute))  # noqa: DTZ001
        Order.objects.filter(pk=order.pk).update(created=created)

    data = gql_client.query(STATS_BETWEEN, dict(zip(("start", "end"), between, strict=True))).data
    series = data["productStats"]
    assert [point for one in series for point in one["data"]] == [{"x": f"2026-03-0{day}", "y": day} for day in days]
    for counts in data["orderStats"].values():
        assert sum(int(stat["count"]) for stat in counts) == len(days)
    assert data["allProducts"] == [{"userCounts": [{"count": sum(days), "name": "Test U"}] if days else []}]
    assert Decimal(data["allUsers"][0]["profile"]["orderSumTotal"]) == sum(10**day for day in days)


def test_listing_people_takes_as_few_queries_however_many_they_are(
    user, gql_client, django_user_model, django_assert_num_queries
):
    for number in range(5):
        person = django_user_model.objects.create(username=f"person{number}", first_name=f"Person {number}")
        UserProfile.objects.create(user=person)
    older = Order.objects.create(customer=user, order_sum=10)
    Order.objects.filter(pk=older.pk).update(created=older.created - timedelta(days=3))
    latest = Order.objects.create(customer=user, order_sum=10)

    with django_assert_num_queries(2):
        data = gql_client.query("{ allUsers { id firstName profile { id balance image lastPurchaseDate } } }").data

    dates = {person["firstName"]: person["profile"]["lastPurchaseDate"] for person in data["allUsers"]}
    assert len(dates) == 6
    assert datetime.fromisoformat(dates.pop(user.first_name)) == latest.created
    assert {date[:4] for date in dates.values()} == {"0001"}


LIMIT_EXCEEDED = re.compile("maximum operation depth|aliases found|tokens")


@pytest.mark.parametrize(
    "query",
    [
        pytest.param("{ orderList " + "{ orderlines { order " * 5 + "{ id }" + " } }" * 5 + " }", id="depth"),
        pytest.param("{" + " ".join(f"a{number}: saldoMax" for number in range(16)) + "}", id="aliases"),
        pytest.param("{" + " saldoMax" * 1001 + "}", id="length"),
    ],
)
def test_queries_that_ask_for_too_much_are_refused(db, gql_client, query):  # noqa: ARG001
    result = gql_client.query(query, assert_no_errors=False)
    assert result.data is None
    assert LIMIT_EXCEEDED.search(result.errors[0]["message"])


def test_the_frontends_queries_are_within_the_limits(db, gql_client):  # noqa: ARG001
    documents = sorted(Path("frontend/src").rglob("*.graphql"))
    assert documents
    for document in documents:
        result = gql_client.query(document.read_text(), assert_no_errors=False)
        # Without variables many of them fail, but not before the limits are checked
        assert not any(LIMIT_EXCEEDED.search(error["message"]) for error in result.errors or []), document


def _sell_and_stock(number):
    """A person, a product, and everything that can happen to them."""
    person = DjangoUser.objects.create(username=f"buyer{number}", first_name=f"Person {number}", last_name="Nord")
    UserProfile.objects.create(user=person, balance=100)
    product = Product.objects.create(name=f"Vare {number}", sale_price_int=20, sale_price_ext=30, inventory_amount=3)
    for amount, unit_price in ((2, 10 + number), (2, 20 + number)):
        InventoryTransaction.objects.create(user=person, product=product, amount=amount, unit_price=unit_price)
    order = Order.objects.create(customer=person, order_sum=20 * number)
    OrderLine.objects.create(order=order, product=product, amount=number, unit_price=20)
    Transaction.objects.create(user=person, amount=100)


LIST_PAGES = [
    "inventory/inventoryPage",
    "log/orderList",
    "log/purchaseList",
    "log/transactionList",
    "menu/menu",
    "register/allProducts",
    "register/allUsers",
    "stats/allProductUserCounts",
    "stats/userStats",
]


@pytest.mark.parametrize("page", LIST_PAGES)
def test_a_longer_list_takes_no_more_queries(db, gql_client, page):  # noqa: ARG001
    query = Path(f"frontend/src/features/{page}.graphql").read_text()
    queries = []
    for numbers in ((1,), (2, 3, 4)):
        for number in numbers:
            _sell_and_stock(number)
        with CaptureQueriesContext(connection) as captured:
            gql_client.query(query)
        queries.append(len(captured))
    assert queries[0] == queries[1]


def test_each_row_of_a_list_has_its_own_numbers(db, gql_client):  # noqa: ARG001
    for number in (1, 2):
        _sell_and_stock(number)
    Product.objects.create(name="Vare 3", sale_price_int=20, sale_price_ext=30)
    UserProfile.objects.create(user=DjangoUser.objects.create(username="other", first_name="Other"))

    data = gql_client.query("""{
        allProducts { userCounts wholesaleUnitPrice wholesaleValue }
        allUsers { firstName profile { orderSumTotal never: orderSumTotal(end: "2000-01-01") } }
    }""").data

    products = [
        (each["userCounts"], Decimal(each["wholesaleUnitPrice"]), Decimal(each["wholesaleValue"]))
        for each in data["allProducts"]
    ]
    assert products == [
        ([{"name": "Person 1 N", "count": 1}], 21, 63),
        ([{"name": "Person 2 N", "count": 2}], 22, 66),
        ([], 0, 0),
    ]
    people = {each["firstName"]: each["profile"] for each in data["allUsers"]}
    assert {name: Decimal(each["orderSumTotal"]) for name, each in people.items()} == {
        "Person 1": 20,
        "Person 2": 40,
        "Other": 0,
    }
    assert {Decimal(each["never"]) for each in people.values()} == {0}


def test_numbers_are_fetched_again_for_each_change(user, product, gql_client):
    """Two purchases in one request: the second answer must not repeat the first one's price."""
    buy = f"""createInventoryTransaction(data: {{productId: %s, registeredById: {user.pk}, amount: 1, unitPrice: "%s"}}) {{
        ... on CreateInventoryTransactionSuccess {{ inventoryTransaction {{ product {{ wholesaleUnitPrice }} }} }}
    }}"""
    Product.objects.filter(pk=product.pk).update(inventory_amount=0)
    data = gql_client.query(f"mutation {{ a: {buy % (product.pk, 7)} b: {buy % (product.pk, 9)} }}").data
    prices = [Decimal(data[each]["inventoryTransaction"]["product"]["wholesaleUnitPrice"]) for each in "ab"]
    assert prices == [7, 9]


def test_who_bought_goods_is_never_blank(db, product, gql_client):  # noqa: ARG001
    people = [
        DjangoUser.objects.create_user("leander"),
        DjangoUser.objects.create_user("kari@example.com"),
        DjangoUser.objects.create_user("ola@example.com", first_name="Ola", last_name="Nordmann"),
    ]
    for person in people:
        InventoryTransaction.objects.create(user=person, bought_by=person, product=product, amount=1, unit_price=1)
    result = gql_client.query("{ inventoryTransactionList { boughtBy { displayName } user { displayName } } }")
    rows = result.data["inventoryTransactionList"]
    assert {row["boughtBy"]["displayName"] for row in rows} == {"leander", "kari", "Ola Nordmann"}
    assert all(row["boughtBy"] == row["user"] for row in rows)
