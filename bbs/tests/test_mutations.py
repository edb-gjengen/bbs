import importlib
import re
from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from django.apps import apps as django_apps
from django.contrib.auth import get_user_model
from django.utils import timezone

from bbs.models import BarSettings, InventoryTransaction, Order, OrderLine, Product, Transaction, UserProfile

CREATE_ORDER = """
mutation CreateOrder($customerId: ID!, $isExternal: Boolean!, $orderLines: [OrderLineInput!]!) {
  createOrder(customerId: $customerId, isExternal: $isExternal, orderLines: $orderLines) {
    ... on CreateOrderSuccess {
      order { id orderSum orderlines { id product { id } } }
    }
    ... on InsufficientFunds {
      amountLacking
      error
    }
    ... on FormErrors {
      message
    }
  }
}
"""

CREATE_DEPOSIT = """
mutation CreateDeposit($userId: ID!, $amount: Int!) {
  createDeposit(userId: $userId, amount: $amount) {
    ... on CreateDepositSuccess {
      transaction { id amount }
    }
    ... on AboveMaxSaldo {
      maxSaldo
      above
    }
    ... on FormErrors {
      message
    }
  }
}
"""

CREATE_USER = """
mutation CreateUser($input: UserInput!) {
  createUser(input: $input) {
    id
    firstName
    lastName
  }
}
"""


def test_user_not_found(db, gql_client):  # noqa: ARG001
    result = gql_client.query(
        """
        query User($userId: ID!) {
          user(userId: $userId) {
            id
          }
        }
        """,
        {"userId": "999"},
        assert_no_errors=False,
    )

    assert result.errors
    error = result.errors[0]
    assert error["path"] == ["user"]
    assert error["extensions"]["code"] == "NOT_FOUND"
    assert error["extensions"]["model"] == "User"


def test_create_order(product, gql_client):
    assert Order.objects.count() == 0
    variables = {
        "customerId": "external",
        "isExternal": True,
        "orderLines": [{"productId": product.id, "amount": 1}],
    }
    query = """
    mutation CreateOrder($customerId: ID!, $isExternal: Boolean!, $orderLines: [OrderLineInput!]!) {
      createOrder(customerId: $customerId, isExternal: $isExternal, orderLines: $orderLines) {
        ... on CreateOrderSuccess {
          order {
            id
            orderSum
            orderlines {
              id
              product {
                id
              }
            }
          }
        }
      }
    }
    """
    res = gql_client.query(query, variables)
    assert res
    assert not res.errors
    assert res.data
    order_lines = res.data.get("createOrder", {}).get("order", {}).get("orderlines", [])
    assert order_lines
    assert order_lines[0]["product"]["id"] == str(product.id)
    assert Order.objects.count() == 1
    o = Order.objects.first()
    assert o.orderlines.first().product.id == product.id


def test_create_inventory_transaction_needs_the_one_registering(product, gql_client):
    result = gql_client.query(
        """
        mutation CreateInventoryTransaction($data: InventoryTransactionInput!) {
          createInventoryTransaction(data: $data) {
            ... on FormErrors { message }
          }
        }
        """,
        variables={"data": {"productId": str(product.id), "amount": 5, "unitPrice": "12.5"}},
        assert_no_errors=False,
    )

    assert result.errors
    product.refresh_from_db()
    assert product.inventory_amount == 0
    assert InventoryTransaction.objects.count() == 0


def test_create_inventory_transaction_updates_stock(product, user, gql_client):

    result = gql_client.query(
        """
        mutation CreateInventoryTransaction($data: InventoryTransactionInput!) {
          createInventoryTransaction(data: $data) {
            ... on CreateInventoryTransactionSuccess {
              inventoryTransaction {
                amount
                unitPrice
                product { id inventoryAmount }
                user { id }
                boughtBy { id }
              }
            }
          }
        }
        """,
        variables={
            "data": {
                "productId": str(product.id),
                "amount": 5,
                "unitPrice": "12.5",
                "comment": "Restock",
                "registeredById": str(user.id),
            }
        },
    )

    assert not result.errors
    transaction = result.data["createInventoryTransaction"]["inventoryTransaction"]
    assert transaction["amount"] == 5
    assert transaction["unitPrice"] == "12.5"
    assert transaction["product"]["inventoryAmount"] == 5
    # The app has no login: the one registering chooses themselves, and bought it unless told otherwise
    assert transaction["user"]["id"] == str(user.id)
    assert transaction["boughtBy"]["id"] == str(user.id)
    product.refresh_from_db()
    assert product.inventory_amount == 5
    assert product.active


def test_create_inventory_transaction_reactivates_inactive_product(product, user, gql_client):
    product.active = False
    product.save()

    result = gql_client.query(
        """
        mutation CreateInventoryTransaction($data: InventoryTransactionInput!) {
          createInventoryTransaction(data: $data) {
            ... on CreateInventoryTransactionSuccess { inventoryTransaction { product { active inventoryAmount } } }
            ... on FormErrors { message }
          }
        }
        """,
        variables={
            "data": {"productId": str(product.id), "amount": 3, "unitPrice": "12.5", "registeredById": str(user.id)}
        },
    )

    assert not result.errors
    assert result.data["createInventoryTransaction"]["inventoryTransaction"]["product"] == {
        "active": True,
        "inventoryAmount": 3,
    }


def test_inventory_report_aggregates_period_data(product, gql_client):
    user = get_user_model().objects.create_user(username="report-user")
    InventoryTransaction.objects.create(user=user, product=product, amount=5, unit_price=10)
    transaction = Transaction.objects.create(user=user, amount=100)
    order = Order.objects.create(order_sum=30)
    OrderLine.objects.create(order=order, product=product, amount=2, unit_price=15)
    start_time = timezone.make_naive(timezone.now() - timezone.timedelta(days=1))
    end_time = timezone.make_naive(timezone.now() + timezone.timedelta(days=1))

    result = gql_client.query(
        """
        query InventoryReport($startTime: DateTime!, $endTime: DateTime!) {
          inventoryReport(startTime: $startTime, endTime: $endTime) {
            products {
              productId
              purchaseUnits
              purchaseValue
              salesUnits
              salesValue
            }
            inventoryPurchases
            productSales
            deposits
            orderPurchases
            balanceAtStart
            balanceAtEnd
          }
        }
        """,
        variables={"startTime": start_time.isoformat(), "endTime": end_time.isoformat()},
    )

    assert not result.errors
    report = result.data["inventoryReport"]
    assert report["products"] == [
        {
            "productId": str(product.id),
            "purchaseUnits": 5,
            "purchaseValue": "50",
            "salesUnits": 2,
            "salesValue": "30",
        }
    ]
    assert report["inventoryPurchases"] == "50"
    assert report["productSales"] == "30"
    assert report["deposits"] == "100"
    assert report["orderPurchases"] == "30"
    assert report["balanceAtStart"] == "0"
    assert report["balanceAtEnd"] == "70"
    assert transaction.amount == 100

    products_result = gql_client.query(
        """
        query InventoryProducts {
          allProducts {
            id
            active
            inventoryAmount
            wholesaleUnitPrice
            wholesaleValue
          }
          inventoryTransactionCount
          inventoryTransactionList(ordering: [{created: DESC}], pagination: {limit: 20, offset: 0}) {
            amount
            unitPrice
            product { name }
            user { firstName lastName }
          }
        }
        """
    )

    assert not products_result.errors
    assert products_result.data["allProducts"][0]["active"]
    assert products_result.data["inventoryTransactionList"][0]["amount"] == 5
    assert products_result.data["inventoryTransactionCount"] == len(products_result.data["inventoryTransactionList"])


def test_create_order_no_customer(product, gql_client):
    res = gql_client.query(
        CREATE_ORDER,
        {
            "customerId": "999",
            "isExternal": False,
            "orderLines": [{"productId": product.id, "amount": 1}],
        },
    )
    assert not res.errors
    assert res.data["createOrder"]["message"]


def test_create_order_empty_lines(product, gql_client):  # noqa: ARG001
    res = gql_client.query(
        CREATE_ORDER,
        {
            "customerId": "external",
            "isExternal": True,
            "orderLines": [],
        },
    )
    assert not res.errors
    assert res.data["createOrder"]["message"]


def test_create_order_insufficient_funds(user, product, gql_client):
    res = gql_client.query(
        CREATE_ORDER,
        {
            "customerId": str(user.id),
            "isExternal": False,
            "orderLines": [{"productId": product.id, "amount": 1}],
        },
    )
    assert not res.errors
    assert res.data["createOrder"]["amountLacking"] == 25
    assert res.data["createOrder"]["error"] is True
    assert Order.objects.count() == 0
    product.refresh_from_db()
    assert product.inventory_amount == 0


def test_create_order_from_the_balance(user, product, gql_client):
    user.profile.balance = 100
    user.profile.save()
    res = gql_client.query(
        CREATE_ORDER,
        {
            "customerId": str(user.id),
            "isExternal": False,
            "orderLines": [{"productId": product.id, "amount": 1}],
        },
    )
    assert not res.errors
    assert res.data["createOrder"]["order"]
    user.profile.refresh_from_db()
    assert user.profile.balance == 65
    product.refresh_from_db()
    assert product.inventory_amount == -1
    assert not product.active


def test_create_order_deactivates_sold_out_product(user, product, gql_client):
    product.inventory_amount = 2
    product.save()
    user.profile.balance = 100
    user.profile.save()

    def buy():
        res = gql_client.query(
            CREATE_ORDER,
            {
                "customerId": str(user.id),
                "isExternal": False,
                "orderLines": [{"productId": product.id, "amount": 1}],
            },
        )
        assert not res.errors
        product.refresh_from_db()

    buy()
    assert product.inventory_amount == 1
    assert product.active
    buy()
    assert product.inventory_amount == 0
    assert not product.active


def test_what_is_always_in_stock_can_be_sold_without_stock(user, product, gql_client):
    product.inventory_amount = 0
    product.always_in_stock = True
    product.save()
    user.profile.balance = 100
    user.profile.save()

    res = gql_client.query(
        CREATE_ORDER,
        {"customerId": str(user.id), "isExternal": False, "orderLines": [{"productId": product.id, "amount": 2}]},
    )
    assert not res.errors, res.errors
    assert res.data["createOrder"]["order"], res.data
    product.refresh_from_db()
    assert (product.inventory_amount, product.active) == (0, True)


def test_create_order_exact_balance(user, product, gql_client):
    user.profile.balance = 35
    user.profile.save()
    res = gql_client.query(
        CREATE_ORDER,
        {
            "customerId": str(user.id),
            "isExternal": False,
            "orderLines": [{"productId": product.id, "amount": 1}],
        },
    )
    assert not res.errors
    assert res.data["createOrder"]["order"]
    user.profile.refresh_from_db()
    assert user.profile.balance == 0


def test_create_deposit(user, gql_client):
    res = gql_client.query(CREATE_DEPOSIT, {"userId": str(user.id), "amount": 100})
    assert not res.errors
    assert res.data["createDeposit"]["transaction"]
    assert Transaction.objects.count() == 1
    user.profile.refresh_from_db()
    assert user.profile.balance == 110


def test_create_deposit_invalid_user(db, gql_client):  # noqa: ARG001
    res = gql_client.query(CREATE_DEPOSIT, {"userId": "999", "amount": 100})
    assert not res.errors
    assert res.data["createDeposit"]["message"]


def test_create_deposit_invalid_amount(user, gql_client):
    res = gql_client.query(CREATE_DEPOSIT, {"userId": str(user.id), "amount": 0})
    assert not res.errors
    assert res.data["createDeposit"]["message"]


def test_create_deposit_above_max_saldo(user, gql_client):
    # The balance is 10, and the maximum 5000 until it is changed in the Django admin
    up_to_the_max = gql_client.query(CREATE_DEPOSIT, {"userId": str(user.id), "amount": 4990}).data["createDeposit"]
    assert up_to_the_max["transaction"]["amount"] == "4990"
    Transaction.objects.all().delete()
    user.profile.balance = 10
    user.profile.save()
    res = gql_client.query(CREATE_DEPOSIT, {"userId": str(user.id), "amount": 5000})
    assert not res.errors
    assert res.data["createDeposit"]["maxSaldo"] == 5000
    assert res.data["createDeposit"]["above"] == 10
    assert Transaction.objects.count() == 0


def test_create_deposit_1337(user, gql_client):
    # balance=10, so amount=1327 makes balance+amount==1337, bypassing max saldo
    res = gql_client.query(CREATE_DEPOSIT, {"userId": str(user.id), "amount": 1327})
    assert not res.errors
    assert res.data["createDeposit"]["transaction"]


def test_create_user(db, gql_client):  # noqa: ARG001
    res = gql_client.query(CREATE_USER, {"input": {"email": "new@example.com", "firstName": "New", "lastName": "User"}})
    assert not res.errors
    assert get_user_model().objects.filter(username="new@example.com").exists()
    assert UserProfile.objects.count() == 1


def test_create_user_with_an_email_in_use(user, gql_client):
    for email in (user.username, user.username.upper()):
        res = gql_client.query(
            CREATE_USER, {"input": {"email": email, "firstName": "New", "lastName": "User"}}, assert_no_errors=False
        )
        assert res.errors[0]["extensions"]["code"] == "EMAIL_TAKEN"
    assert get_user_model().objects.count() == 1


PAY = """
mutation Pay(
  $customerId: ID!, $isExternal: Boolean!, $orderLines: [OrderLineInput!]!, $method: PaymentMethod, $recipient: ID
) {
  createOrder(
    customerId: $customerId, isExternal: $isExternal, orderLines: $orderLines, paymentMethod: $method,
    vippsRecipientId: $recipient
  ) {
    ... on CreateOrderSuccess {
      order { orderSum bongSum paymentMethod orderlines { amount bonger unitPrice } }
    }
    ... on InsufficientFunds { amountLacking }
    ... on FormErrors { message fields { field } }
  }
}
"""


def pay(gql_client, customer, lines, method=None, recipient=None):
    variables = {
        "customerId": str(customer.id) if customer else "external",
        "isExternal": customer is None,
        "orderLines": lines,
        "method": method,
        "recipient": str(recipient.id) if recipient else None,
    }
    res = gql_client.query(PAY, variables)
    assert not res.errors
    return as_numbers(res.data["createOrder"])


def as_numbers(value):
    """The result with amounts as numbers, so "35.0" and "35" compare equal."""
    if isinstance(value, dict):
        return {key: as_numbers(item) for key, item in value.items()}
    if isinstance(value, list):
        return [as_numbers(item) for item in value]
    if isinstance(value, str) and re.fullmatch(r"-?\d+(\.\d+)?", value):
        return Decimal(value)
    return value


def test_ekstern_pays_cash_by_default(product, gql_client):
    result = pay(gql_client, None, [{"productId": product.id, "amount": 2}])
    assert result["order"] == {
        "orderSum": 70,
        "bongSum": 0,
        "paymentMethod": "KONTANT",
        "orderlines": [{"amount": 2, "bonger": 0, "unitPrice": 35}],
    }


@pytest.mark.parametrize(
    ("rights", "price"),
    [({}, 35), ({"is_staff": True}, 30), ({"is_superuser": True}, 30)],
    ids=["person", "admin", "superuser"],
)
def test_only_admins_pay_internal_prices(user, product, gql_client, rights, price):
    get_user_model().objects.filter(pk=user.pk).update(**rights)
    order = pay(gql_client, user, [{"productId": product.id, "amount": 1}], "KONTANT")["order"]
    assert (order["orderSum"], order["orderlines"][0]["unitPrice"]) == (price, price)
    # The kasse shows prices by this
    assert gql_client.query("{ allUsers { internalPrices } }").data == {"allUsers": [{"internalPrices": price == 30}]}


def test_an_admin_selling_to_ekstern_gets_external_prices(admin_user, product, gql_client):
    variables = {
        "customerId": str(admin_user.id),
        "isExternal": True,
        "orderLines": [{"productId": product.id, "amount": 1}],
    }
    assert as_numbers(gql_client.query(PAY, variables).data["createOrder"])["order"]["orderSum"] == 35


@pytest.fixture
def vipps_to(db):  # noqa: ARG001
    """Someone set up in the admin to take Vipps in the kasse."""
    person = get_user_model().objects.create_user(username="vera", first_name="Vera", last_name="Vipps")
    UserProfile.objects.create(user=person, vipps_recipient=True)
    # So that a beer can be paid by Vipps here; the minimum has tests of its own
    BarSettings.objects.update_or_create(pk=1, defaults={"vipps_minimum": 0})
    return person


def test_ekstern_can_pay_by_vipps_but_not_from_a_balance(product, gql_client, vipps_to):
    order = pay(gql_client, None, [{"productId": product.id, "amount": 1}], "VIPPS", vipps_to)["order"]
    assert order["paymentMethod"] == "VIPPS"
    assert Order.objects.get().vipps_recipient == vipps_to
    assert "saldo" in pay(gql_client, None, [{"productId": product.id, "amount": 1}], "SALDO")["message"]


def test_a_person_paying_by_vipps_keeps_their_balance(user, product, gql_client, vipps_to):
    result = pay(gql_client, user, [{"productId": product.id, "amount": 1}], "VIPPS", vipps_to)
    assert result["order"]["paymentMethod"] == "VIPPS"
    assert result["order"]["orderSum"] == 35
    user.profile.refresh_from_db()
    assert user.profile.balance == 10
    assert Order.objects.get().customer == user


def test_bonger_alone_pay_for_cheap_products(product, gql_client):
    BarSettings.objects.update_or_create(pk=1, defaults={"bong_value": 50})
    result = pay(gql_client, None, [{"productId": product.id, "amount": 2, "bonger": 2}], "KONTANT")
    assert result["order"]["paymentMethod"] == "BONG"
    assert result["order"]["orderSum"] == 0
    assert result["order"]["bongSum"] == 70  # what the products cost; no change is given


def test_a_bong_pays_up_to_its_value(user, gql_client):
    BarSettings.objects.update_or_create(pk=1, defaults={"bong_value": 50})
    pricey = Product.objects.create(name="Julebrygg", sale_price_int=60, sale_price_ext=70)
    result = pay(gql_client, user, [{"productId": pricey.id, "amount": 2, "bonger": 1}])
    # 2 x 70, less one bong of 50, from a balance of 10: 80 lacking
    assert result["amountLacking"] == 80

    user.profile.balance = 100
    user.profile.save()
    result = pay(gql_client, user, [{"productId": pricey.id, "amount": 1, "bonger": 1}])
    assert result["order"] == {
        "orderSum": 20,
        "bongSum": 50,
        "paymentMethod": "SALDO",
        "orderlines": [{"amount": 1, "bonger": 1, "unitPrice": 70}],
    }
    user.profile.refresh_from_db()
    assert user.profile.balance == 80


def test_bonger_are_checked(product, gql_client):
    assert "bonger" in pay(gql_client, None, [{"productId": product.id, "amount": 1, "bonger": 2}])["message"]
    assert "bonger" in pay(gql_client, None, [{"productId": product.id, "amount": 1, "bonger": -1}])["message"]
    assert "Bongene" in pay(gql_client, None, [{"productId": product.id, "amount": 1}], "BONG")["message"]
    assert "minst 1" in pay(gql_client, None, [{"productId": product.id, "amount": 0}])["message"]
    assert Order.objects.count() == 0


def test_bong_value_setting(gql_client, db):  # noqa: ARG001
    BarSettings.objects.update_or_create(pk=1, defaults={"bong_value": 60})
    assert gql_client.query("{ bongValue }").data == {"bongValue": 60}


def test_inventory_report_splits_payments(user, product, gql_client, vipps_to):
    BarSettings.objects.update_or_create(pk=1, defaults={"bong_value": 50})
    Transaction.objects.create(user=user, amount=100)
    user.profile.balance = 100
    user.profile.save()
    pay(gql_client, user, [{"productId": product.id, "amount": 1}])  # 35 from the balance
    pay(gql_client, None, [{"productId": product.id, "amount": 1}])  # 35 in cash
    pay(gql_client, None, [{"productId": product.id, "amount": 2, "bonger": 1}], "VIPPS", vipps_to)  # 35, one bong
    start_time = timezone.make_naive(timezone.now() - timezone.timedelta(days=1))
    end_time = timezone.make_naive(timezone.now() + timezone.timedelta(days=1))

    result = gql_client.query(
        """
        query Report($startTime: DateTime!, $endTime: DateTime!) {
          inventoryReport(startTime: $startTime, endTime: $endTime) {
            orderPurchases balancePurchases cashSales vippsSales bonger bongSum balanceAtEnd
            products { salesUnits }
          }
        }
        """,
        {"startTime": start_time.isoformat(), "endTime": end_time.isoformat()},
    )

    assert not result.errors
    assert result.data["inventoryReport"] == {
        "orderPurchases": "105",
        "balancePurchases": "35",
        "cashSales": "35",
        "vippsSales": "35",
        "bonger": 1,
        "bongSum": "35",
        # Deposits of 100, less only what was paid from the balance
        "balanceAtEnd": "65",
        "products": [{"salesUnits": 4}],
    }


def test_migration_marks_ekstern_orders_as_cash(user):
    Order.objects.create(customer=user, order_sum=30)
    Order.objects.create(order_sum=35)
    importlib.import_module("bbs.migrations.0006_order_payment_method").ekstern_paid_cash(django_apps, None)
    assert dict(Order.objects.values_list("order_sum", "payment_method")) == {30: "saldo", 35: "kontant"}


REGISTER_PURCHASE = """
    mutation CreateInventoryTransaction($data: InventoryTransactionInput!) {
      createInventoryTransaction(data: $data) {
        __typename
        ... on FormErrors { message }
      }
    }
"""
LAST_PURCHASE = "query($id: ID!) { lastPurchase(productId: $id) { amount unitPrice packSize } }"


def test_pack_price_survives_being_stored_per_unit(product, user, gql_client):
    # Two six-packs at 119.90
    data = {
        "productId": str(product.id),
        "registeredById": str(user.id),
        "amount": 12,
        "unitPrice": "19.9833",
        "packSize": 6,
    }
    result = gql_client.query(REGISTER_PURCHASE, variables={"data": data})
    assert result.data["createInventoryTransaction"]["__typename"] == "CreateInventoryTransactionSuccess"

    product.refresh_from_db()
    assert product.inventory_amount == 12
    purchase = gql_client.query(LAST_PURCHASE, variables={"id": str(product.id)}).data["lastPurchase"]
    assert (purchase["amount"], purchase["packSize"]) == (12, 6)
    assert round(float(purchase["unitPrice"]) * purchase["packSize"], 2) == 119.90


def test_purchase_without_pack_size_is_of_single_units(product, user, gql_client):
    data = {"productId": str(product.id), "registeredById": str(user.id), "amount": 3, "unitPrice": "12.5"}
    gql_client.query(REGISTER_PURCHASE, variables={"data": data})
    assert InventoryTransaction.objects.get().pack_size == 1


def test_pack_size_must_be_positive(product, user, gql_client):
    data = {
        "productId": str(product.id),
        "registeredById": str(user.id),
        "amount": 3,
        "unitPrice": "12.5",
        "packSize": 0,
    }
    result = gql_client.query(REGISTER_PURCHASE, variables={"data": data})
    assert result.data["createInventoryTransaction"]["message"] == "En pakke må ha minst én enhet."
    product.refresh_from_db()
    assert product.inventory_amount == 0


def test_last_purchase_skips_corrections_and_other_products(product, user, gql_client):
    def last_purchase():
        return gql_client.query(LAST_PURCHASE, variables={"id": str(product.id)}).data["lastPurchase"]

    other = Product.objects.create(name="other", sale_price_ext=35, sale_price_int=30)
    InventoryTransaction.objects.create(user=user, product=other, amount=6, unit_price=99)
    assert last_purchase() is None

    InventoryTransaction.objects.create(user=user, product=product, amount=6, unit_price=10)
    InventoryTransaction.objects.create(user=user, product=product, amount=24, unit_price=11, pack_size=24)
    InventoryTransaction.objects.create(user=user, product=product, amount=-2, unit_price=50)
    InventoryTransaction.objects.create(user=user, product=product, amount=2, unit_price=0)
    assert (last_purchase()["amount"], last_purchase()["packSize"]) == (24, 24)


SEND_ORDER = """
mutation Send(
  $customerId: ID!, $isExternal: Boolean!, $orderLines: [OrderLineInput!]!, $method: PaymentMethod, $requestId: UUID
) {
  createOrder(
    customerId: $customerId, isExternal: $isExternal, orderLines: $orderLines, paymentMethod: $method,
    requestId: $requestId
  ) {
    __typename
    ... on CreateOrderSuccess { order { id } }
    ... on AlreadyRegistered { message }
    ... on FormErrors { message }
  }
}
"""

SEND_DEPOSIT = """
mutation Send($userId: ID!, $amount: Int!, $requestId: UUID) {
  createDeposit(userId: $userId, amount: $amount, requestId: $requestId) {
    __typename
    ... on CreateDepositSuccess { transaction { id } }
    ... on AlreadyRegistered { message }
  }
}
"""


def send_order(gql_client, customer, lines, request_id, method=None):
    variables = {
        "customerId": str(customer.id) if customer else "external",
        "isExternal": customer is None,
        "orderLines": lines,
        "method": method,
        "requestId": request_id and str(request_id),
    }
    res = gql_client.query(SEND_ORDER, variables)
    assert not res.errors
    return res.data["createOrder"]


def send_deposit(gql_client, user, amount, request_id):
    res = gql_client.query(SEND_DEPOSIT, {"userId": str(user.id), "amount": amount, "requestId": str(request_id)})
    assert not res.errors
    return res.data["createDeposit"]


def test_an_order_sent_twice_is_registered_once(user, product, gql_client):
    UserProfile.objects.filter(user=user).update(balance=35)
    Product.objects.filter(pk=product.pk).update(inventory_amount=1)
    lines = [{"productId": product.id, "amount": 1}]
    request_id = uuid4()

    first = send_order(gql_client, user, lines, request_id)
    # The balance and the stock are used up by now, which mustn't matter
    assert send_order(gql_client, user, lines, request_id) == first
    assert Order.objects.count() == 1
    assert UserProfile.objects.get(user=user).balance == 0
    assert Product.objects.get(pk=product.pk).inventory_amount == 0


def test_equal_orders_with_their_own_ids_or_none_are_all_registered(product, gql_client):
    for request_id in (uuid4(), uuid4(), None, None):
        send_order(gql_client, None, [{"productId": product.id, "amount": 1}], request_id)
    assert Order.objects.count() == 4


def test_an_order_paid_with_bonger_can_be_sent_again(product, gql_client):
    product.sale_price_ext = 40
    product.save()
    lines = [{"productId": product.id, "amount": 1, "bonger": 1}]
    request_id = uuid4()
    first = send_order(gql_client, None, lines, request_id, "VIPPS")
    assert first["__typename"] == "CreateOrderSuccess"
    assert send_order(gql_client, None, lines, request_id, "VIPPS") == first


def test_an_order_changed_before_it_is_sent_again(user, product, gql_client):
    UserProfile.objects.filter(user=user).update(balance=500)
    one = [{"productId": product.id, "amount": 1}]
    request_id = uuid4()
    send_order(gql_client, user, one, request_id)

    changed = [
        (user, [{"productId": product.id, "amount": 2}], None),
        (user, [{"productId": product.id, "amount": 1, "bonger": 1}], None),
        (user, one, "VIPPS"),
        (None, one, None),
        (user, [], None),
    ]
    for customer, lines, method in changed:
        assert send_order(gql_client, customer, lines, request_id, method) == {
            "__typename": "AlreadyRegistered",
            "message": "Forrige forsøk gikk gjennom likevel: Test kjøpte 1 borg. Registrer bare det som mangler.",
        }
    assert Order.objects.count() == 1
    assert UserProfile.objects.get(user=user).balance == 465


def test_an_id_can_be_used_again_after_a_refusal(user, product, gql_client):
    lines = [{"productId": product.id, "amount": 1}]
    request_id = uuid4()
    assert send_order(gql_client, user, lines, request_id)["__typename"] == "InsufficientFunds"
    UserProfile.objects.filter(user=user).update(balance=100)
    assert send_order(gql_client, user, lines, request_id)["__typename"] == "CreateOrderSuccess"


def test_a_deposit_sent_twice_is_registered_once(user, gql_client):
    request_id = uuid4()
    first = send_deposit(gql_client, user, 600, request_id)
    # A second one would go above the highest balance, if it counted
    assert send_deposit(gql_client, user, 600, request_id) == first
    assert send_deposit(gql_client, user, 50, request_id) == {
        "__typename": "AlreadyRegistered",
        "message": "Forrige forsøk gikk gjennom likevel: Test satte inn 600 kr. Registrer bare det som mangler.",
    }
    assert Transaction.objects.count() == 1
    assert UserProfile.objects.get(user=user).balance == 610


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"unitPrice": "-5"}, "Prisen kan ikke være negativ."),
        ({"unitPrice": "NaN"}, "Prisen må være et tall."),
        ({"unitPrice": "Infinity"}, "Prisen må være et tall."),
        ({"unitPrice": "7038010069307"}, "Prisen er for høy."),
        ({"unitPrice": "100000"}, "Prisen er for høy."),
        ({"amount": 70380100}, "Antallet er for høyt."),
        ({"amount": -70380100}, "Antallet er for høyt."),
        ({"packSize": 70380100}, "Så store pakker finnes ikke."),
    ],
)
def test_purchases_with_impossible_numbers_are_refused(product, user, gql_client, change, message):
    data = {"productId": str(product.id), "registeredById": str(user.id), "amount": 3, "unitPrice": "12.5", **change}
    result = gql_client.query(REGISTER_PURCHASE, variables={"data": data})
    assert result.data["createInventoryTransaction"]["message"].startswith(message)
    product.refresh_from_db()
    assert product.inventory_amount == 0
    assert not InventoryTransaction.objects.exists()


def test_the_highest_unit_price_can_be_read_again(product, user, gql_client):
    data = {"productId": str(product.id), "registeredById": str(user.id), "amount": 1, "unitPrice": "99999.9999"}
    gql_client.query(REGISTER_PURCHASE, variables={"data": data})
    result = gql_client.query("{ inventoryTransactionList { unitPrice } }")
    assert result.data["inventoryTransactionList"] == [{"unitPrice": "99999.9999"}]


def test_orders_with_impossible_lines_are_refused(product, gql_client):
    def message(*lines):
        return pay(gql_client, None, [{"productId": product_id, "amount": amount} for product_id, amount in lines])[
            "message"
        ]

    assert "mer enn 1000" in message((product.id, 1001))
    assert "én gang" in message((product.id, 1), (product.id, 2))
    assert "finnes ikke" in message((product.id + 1, 1))
    assert "finnes ikke" in message(("abc", 1))
    product.sale_price_ext = 99_999_999
    product.save()
    assert "for høy" in message((product.id, 2))
    product.refresh_from_db()
    assert product.inventory_amount == 0
    assert not Order.objects.exists()


def test_nothing_is_sold_at_another_price_than_the_buyer_was_told(product, gql_client):
    query = """
        mutation($lines: [OrderLineInput!]!, $sum: Decimal) {
          createOrder(customerId: "external", isExternal: true, orderLines: $lines, expectedSum: $sum) {
            __typename
            ... on FormErrors { fields { field } }
          }
        }
    """

    def buy(expected, bonger=0):
        lines = [{"productId": product.id, "amount": 2, "bonger": bonger}]
        return gql_client.query(query, {"lines": lines, "sum": expected}).data["createOrder"]

    refused = {"__typename": "FormErrors", "fields": [{"field": "expected_sum"}]}
    assert buy("60") == refused
    assert buy("70", bonger=1) == refused
    assert not Order.objects.exists()
    for expected, bonger in (("70.00", 0), ("35", 1), (None, 0)):
        assert buy(expected, bonger)["__typename"] == "CreateOrderSuccess"


REGISTER_FOR_SOMEONE = """
mutation CreateInventoryTransaction($data: InventoryTransactionInput!) {
  createInventoryTransaction(data: $data) {
    ... on CreateInventoryTransactionSuccess {
      inventoryTransaction { user { id } boughtBy { id } boughtOn }
    }
    ... on FormErrors { message fields { field } }
  }
}
"""


@pytest.fixture
def registrar(db):  # noqa: ARG001
    person = get_user_model().objects.create_user(username="registrar", first_name="Reg", last_name="Istrar")
    UserProfile.objects.create(user=person)
    return person


@pytest.fixture
def register_purchase(product, registrar, gql_client):
    def register(**data):
        data = {
            "productId": str(product.pk),
            "registeredById": str(registrar.pk),
            "amount": 6,
            "unitPrice": "12.5",
        } | data
        response = gql_client.query(REGISTER_FOR_SOMEONE, variables={"data": data}).data["createInventoryTransaction"]
        return response.get("inventoryTransaction") or response

    return register


def test_someone_else_can_have_bought_the_goods_on_another_day(register_purchase, registrar, user):
    bought = timezone.localdate() - timedelta(days=3)
    assert register_purchase(boughtById=str(user.pk), boughtOn=bought.isoformat()) == {
        "user": {"id": str(registrar.pk)},
        "boughtBy": {"id": str(user.pk)},
        "boughtOn": bought.isoformat(),
    }
    assert timezone.localdate(InventoryTransaction.objects.get().created) == timezone.localdate()


def test_goods_are_bought_today_by_the_one_registering_unless_told_otherwise(register_purchase, registrar):
    me = {"id": str(registrar.pk)}
    today = timezone.localdate().isoformat()
    for data in ({}, {"boughtById": None, "boughtOn": None}):
        assert register_purchase(**data) == {"user": me, "boughtBy": me, "boughtOn": today}


@pytest.mark.parametrize("registrar_id", ["999999", "someone", ""])
def test_the_one_registering_must_be_a_person(register_purchase, product, registrar_id):
    response = register_purchase(registeredById=registrar_id)
    assert (response["message"], response["fields"]) == ("Velg hvem du er.", [{"field": "registered_by_id"}])
    product.refresh_from_db()
    assert (product.inventory_amount, InventoryTransaction.objects.count()) == (0, 0)


def test_an_admin_login_cannot_register(register_purchase, product):
    login = get_user_model().objects.create_user(username="admin-only")
    assert register_purchase(registeredById=str(login.pk))["fields"] == [{"field": "registered_by_id"}]
    product.refresh_from_db()
    assert product.inventory_amount == 0


@pytest.mark.parametrize("buyer", ["999999", "someone", ""])
def test_the_buyer_must_exist(register_purchase, product, buyer):
    response = register_purchase(boughtById=buyer)
    assert (response["message"], response["fields"]) == ("Velg hvem som kjøpte varene.", [{"field": "bought_by_id"}])
    product.refresh_from_db()
    assert (product.inventory_amount, InventoryTransaction.objects.count()) == (0, 0)


def test_goods_cannot_be_bought_in_the_future(register_purchase, product):
    response = register_purchase(boughtOn=(timezone.localdate() + timedelta(days=1)).isoformat())
    assert response["message"] == "Kjøpsdatoen kan ikke være i fremtiden."
    product.refresh_from_db()
    assert product.inventory_amount == 0


def test_the_report_and_the_last_price_go_by_the_day_of_purchase(user, product, gql_client):
    today = timezone.localdate()
    last_month = today - timedelta(days=30)
    for days, price in ((0, 11), (30, 10)):  # the older one registered last
        bought_on = today - timedelta(days=days)
        InventoryTransaction.objects.create(user=user, product=product, amount=1, unit_price=price, bought_on=bought_on)

    last = gql_client.query("query($id: ID!) { lastPurchase(productId: $id) { unitPrice } }", {"id": product.pk}).data
    assert Decimal(last["lastPurchase"]["unitPrice"]) == 11
    for day, value in ((today, 11), (last_month, 10)):
        report = gql_client.query(
            "query($s: DateTime!, $e: DateTime!) { inventoryReport(startTime: $s, endTime: $e) { inventoryPurchases } }",
            {"s": f"{day}T00:00:00", "e": f"{day}T23:59:59.999999"},
        ).data["inventoryReport"]
        assert Decimal(report["inventoryPurchases"]) == value


def test_a_sale_is_kept_to_the_ore(product, user, gql_client):
    Product.objects.filter(pk=product.pk).update(sale_price_ext=Decimal("24.95"), inventory_amount=9)
    UserProfile.objects.filter(user=user).update(balance=Decimal("74.85"))
    result = gql_client.query(
        """mutation($id: ID!, $lines: [OrderLineInput!]!) {
          createOrder(customerId: $id, orderLines: $lines, expectedSum: "74.85") { __typename }
        }""",
        variables={"id": user.pk, "lines": [{"productId": product.pk, "amount": 3}]},
    )
    assert result.data["createOrder"]["__typename"] == "CreateOrderSuccess"
    assert Order.objects.get().order_sum == Decimal("74.85")
    assert UserProfile.objects.get(user=user).balance == 0


def test_people_can_do_without_an_email(db, gql_client):  # noqa: ARG001
    # Different names, but the same once they're made into a username
    for last_name in ("Nord", "-Nord"):
        result = gql_client.query(CREATE_USER, {"input": {"firstName": "Åse", "lastName": last_name, "email": ""}})
        assert result.data["createUser"]["firstName"] == "Åse"
    first, second = get_user_model().objects.filter(first_name="Åse").order_by("pk")
    assert first.username != second.username
    assert first.username.startswith("åse-nord-")
    assert (first.email, first.profile.balance, first.profile.image) == ("", 0, "")


def test_create_user_with_an_email_someone_got_later(user, gql_client):
    user.email = "Later@example.com"
    user.save()
    res = gql_client.query(
        CREATE_USER,
        {"input": {"email": "later@example.com", "firstName": "New", "lastName": "User"}},
        assert_no_errors=False,
    )
    assert res.errors[0]["extensions"]["code"] == "EMAIL_TAKEN"


def create_person(gql_client, first_name, last_name, email=""):
    person = {"firstName": first_name, "lastName": last_name, "email": email}
    return gql_client.query(CREATE_USER, {"input": person}, assert_no_errors=False)


@pytest.mark.parametrize(
    ("first_name", "last_name"),
    [
        ("Test", "User"),
        ("test", "USER"),
        ("  Test ", " User  "),
        ("Test User", ""),
        ("Test  User", "  "),
    ],
)
def test_nobody_can_have_the_same_name_as_someone_else(user, gql_client, first_name, last_name):  # noqa: ARG001
    error = create_person(gql_client, first_name, last_name, "other@example.com").errors[0]
    assert error["extensions"]["code"] == "NAME_TAKEN"
    # Named as they are written in the lists, so it's clear who is meant
    assert "heter Test User." in error["message"]
    assert get_user_model().objects.count() == 1


def test_the_same_name_is_found_also_with_norwegian_letters(db, gql_client):  # noqa: ARG001
    assert not create_person(gql_client, "Åse", "Ødegård").errors
    assert create_person(gql_client, "åSE", "øDEGÅRD").errors[0]["extensions"]["code"] == "NAME_TAKEN"


def test_names_are_stored_without_extra_spaces(db, gql_client):  # noqa: ARG001
    created = create_person(gql_client, "  Ola  Jakob ", " Nordmann ").data["createUser"]
    assert (created["firstName"], created["lastName"]) == ("Ola Jakob", "Nordmann")
    person = get_user_model().objects.get()
    assert (person.first_name, person.last_name) == ("Ola Jakob", "Nordmann")


def test_a_login_without_a_profile_does_not_take_a_name(db, gql_client):  # noqa: ARG001
    get_user_model().objects.create_user(username="admin", first_name="Test", last_name="User")
    assert not create_person(gql_client, "Test", "User").errors


def test_similar_names_are_allowed(user, gql_client):  # noqa: ARG001
    assert not create_person(gql_client, "Test", "User B").errors


@pytest.fixture
def no_vipps_minimum(db):  # noqa: ARG001
    BarSettings.objects.update_or_create(pk=1, defaults={"vipps_minimum": 0})


@pytest.mark.usefixtures("no_vipps_minimum")
@pytest.mark.parametrize("recipient", [None, "nobody", "not-a-recipient"])
def test_vipps_needs_someone_who_takes_vipps(user, product, gql_client, recipient):
    if recipient == "not-a-recipient":
        recipient = user  # has a balance, but isn't set up to take Vipps
    elif recipient == "nobody":
        recipient = type("Nobody", (), {"id": 999999})()
    result = pay(gql_client, None, [{"productId": product.id, "amount": 1}], "VIPPS", recipient)
    assert result["fields"] == [{"field": "vipps_recipient_id"}]
    product.refresh_from_db()
    assert (product.inventory_amount, Order.objects.count()) == (0, 0)


def test_only_vipps_keeps_the_recipient(product, gql_client, vipps_to):
    assert (
        pay(gql_client, None, [{"productId": product.id, "amount": 1}], "KONTANT", vipps_to)["order"]["paymentMethod"]
        == "KONTANT"
    )
    assert Order.objects.get().vipps_recipient is None


DEPOSIT_PAID = """
mutation Deposit($userId: ID!, $amount: Int!, $method: DepositMethod, $recipient: ID) {
  createDeposit(userId: $userId, amount: $amount, paymentMethod: $method, vippsRecipientId: $recipient) {
    ... on CreateDepositSuccess { transaction { amount paymentMethod vippsRecipient { id } } }
    ... on FormErrors { message fields { field } }
  }
}
"""


def deposit(gql_client, user, method=None, recipient=None):
    variables = {"userId": str(user.id), "amount": 50, "method": method, "recipient": recipient and str(recipient.id)}
    return gql_client.query(DEPOSIT_PAID, variables).data["createDeposit"]


def test_a_deposit_by_vipps_names_whose_vipps_got_it(user, gql_client, vipps_to):
    paid = deposit(gql_client, user, "VIPPS", vipps_to)["transaction"]
    assert (paid["paymentMethod"], paid["vippsRecipient"]) == ("VIPPS", {"id": str(vipps_to.id)})
    user.profile.refresh_from_db()
    assert user.profile.balance == 60


@pytest.mark.usefixtures("no_vipps_minimum")
def test_a_deposit_by_vipps_without_a_recipient_is_refused(user, gql_client):
    assert deposit(gql_client, user, "VIPPS")["fields"] == [{"field": "vipps_recipient_id"}]
    user.profile.refresh_from_db()
    assert (user.profile.balance, Transaction.objects.count()) == (10, 0)


def test_deposits_in_cash_or_from_before_have_no_recipient(user, gql_client, vipps_to):
    cash = deposit(gql_client, user, "KONTANT", vipps_to)["transaction"]
    assert (cash["paymentMethod"], cash["vippsRecipient"]) == ("KONTANT", None)
    unknown = deposit(gql_client, user)["transaction"]
    assert unknown["paymentMethod"] is None
    assert list(Transaction.objects.values_list("payment_method", flat=True)) == ["kontant", ""]


def test_vipps_recipients_are_those_set_up_for_it(user, gql_client, vipps_to):  # noqa: ARG001
    result = gql_client.query("{ vippsRecipients { id firstName } }").data["vippsRecipients"]
    assert result == [{"id": str(vipps_to.id), "firstName": "Vera"}]


def test_the_report_adds_up_vipps_by_recipient(user, product, gql_client, vipps_to):
    other = get_user_model().objects.create_user(username="ali", first_name="Ali", last_name="Berg")
    UserProfile.objects.create(user=other, vipps_recipient=True)
    pay(gql_client, None, [{"productId": product.id, "amount": 1}], "VIPPS", vipps_to)  # 35
    pay(gql_client, None, [{"productId": product.id, "amount": 2}], "VIPPS", other)  # 70
    deposit(gql_client, user, "VIPPS", vipps_to)  # 50
    deposit(gql_client, user, "KONTANT")
    start = (timezone.now() - timedelta(days=1)).isoformat()
    end = (timezone.now() + timedelta(days=1)).isoformat()
    report = gql_client.query(
        "query($s: DateTime!, $e: DateTime!) { inventoryReport(startTime: $s, endTime: $e) "
        "{ vippsByRecipient { name orders deposits } } }",
        {"s": start, "e": end},
    ).data["inventoryReport"]
    assert as_numbers(report["vippsByRecipient"]) == [
        {"name": "Ali Berg", "orders": 70, "deposits": 0},
        {"name": "Vera Vipps", "orders": 35, "deposits": 50},
    ]


@pytest.fixture
def vipps_minimum(vipps_to):  # noqa: ARG001
    BarSettings.objects.filter(pk=1).update(vipps_minimum=200)
    return 200


def test_vipps_payments_below_the_minimum_are_refused(product, gql_client, vipps_to, vipps_minimum):  # noqa: ARG001
    five = pay(gql_client, None, [{"productId": product.id, "amount": 5}], "VIPPS", vipps_to)  # 175
    assert five["message"] == "Vipps må være minst 200 kr. Betal kontant i stedet."
    assert not Order.objects.exists()
    six = pay(gql_client, None, [{"productId": product.id, "amount": 6}], "VIPPS", vipps_to)  # 210
    assert six["order"]["paymentMethod"] == "VIPPS"


def test_the_minimum_is_for_what_is_left_after_bonger(product, gql_client, vipps_to, vipps_minimum):  # noqa: ARG001
    BarSettings.objects.filter(pk=1).update(bong_value=50)
    # 7 x 35 = 245, less a bong of 35: 210 by Vipps
    lines = [{"productId": product.id, "amount": 7, "bonger": 1}]
    assert pay(gql_client, None, lines, "VIPPS", vipps_to)["order"]["orderSum"] == 210
    # 6 x 35 = 210, less a bong of 35: 175, too little
    lines = [{"productId": product.id, "amount": 6, "bonger": 1}]
    assert "minst 200 kr" in pay(gql_client, None, lines, "VIPPS", vipps_to)["message"]


def test_the_minimum_is_only_for_vipps(product, gql_client, vipps_minimum):  # noqa: ARG001
    assert (
        pay(gql_client, None, [{"productId": product.id, "amount": 1}], "KONTANT")["order"]["paymentMethod"]
        == "KONTANT"
    )


def test_vipps_deposits_below_the_minimum_are_refused(user, gql_client, vipps_to, vipps_minimum):  # noqa: ARG001
    refused = gql_client.query(
        DEPOSIT_PAID, {"userId": str(user.id), "amount": 150, "method": "VIPPS", "recipient": str(vipps_to.id)}
    ).data["createDeposit"]
    assert refused["fields"] == [{"field": "amount"}]
    assert not Transaction.objects.exists()
    paid = gql_client.query(
        DEPOSIT_PAID, {"userId": str(user.id), "amount": 200, "method": "VIPPS", "recipient": str(vipps_to.id)}
    ).data["createDeposit"]
    assert paid["transaction"]["paymentMethod"] == "VIPPS"
    # Cash has no minimum
    assert deposit(gql_client, user, "KONTANT")["transaction"]["paymentMethod"] == "KONTANT"
