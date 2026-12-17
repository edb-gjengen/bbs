import pytest
from django.contrib.auth.models import User as DjangoUser
from django.core.exceptions import ValidationError

from bbs.models import Card, Product, UserProfile, normalize_scan

USER_BY_CARD = "query UserByCard($uid: String!) { userByCard(uid: $uid) { id firstName } }"
ALL_CARDS = "query { allCards { id uid label user { id } } }"
REGISTER_CARD = """
mutation RegisterCard($uid: String!, $userId: ID!, $label: String!) {
  registerCard(uid: $uid, userId: $userId, label: $label) {
    ... on RegisterCardSuccess { card { id uid label user { id } } }
    ... on FormErrors { message fields { field } }
  }
}
"""
DELETE_CARD = """
mutation DeleteCard($cardId: ID!) {
  deleteCard(cardId: $cardId) {
    ... on DeleteCardSuccess { id }
    ... on FormErrors { message }
  }
}
"""


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("04:a2:3b:c1:5e:6f:80", "04A23BC15E6F80"),
        ("04-A2-3B-C1", "04A23BC1"),
        (" 0012345678\n", "0012345678"),
        ("de ad be ef", "DEADBEEF"),
        ("", ""),
    ],
)
def test_normalize_scan(raw, expected):
    assert normalize_scan(raw) == expected


def test_card_uid_is_normalized_on_save(user):
    card = Card.objects.create(user=user, uid="04:a2:3b:c1")
    assert card.uid == "04A23BC1"


def test_product_barcode_unique_when_set(db):  # noqa: ARG001
    Product.objects.create(name="a", sale_price_ext=1, sale_price_int=1)
    Product.objects.create(name="b", sale_price_ext=1, sale_price_int=1)  # empty barcodes don't clash
    Product.objects.create(name="c", sale_price_ext=1, sale_price_int=1, barcode="7044610873585")
    duplicate = Product(name="d", sale_price_ext=1, sale_price_int=1, barcode="7044610873585")
    with pytest.raises(ValidationError):
        duplicate.full_clean()


def test_product_barcode_in_api(product, gql_client):
    product.barcode = "7044610873585"
    product.save()
    res = gql_client.query("query { allProducts { barcode } }")
    assert res.data["allProducts"][0]["barcode"] == "7044610873585"


def test_user_by_card(user, gql_client):
    Card.objects.create(user=user, uid="04A23BC1")
    res = gql_client.query(USER_BY_CARD, {"uid": "04:a2:3b:c1"})
    assert not res.errors
    assert res.data["userByCard"]["id"] == str(user.id)


@pytest.mark.parametrize("uid", ["UNKNOWN", "", "  "])
def test_user_by_card_unknown(user, gql_client, uid):
    Card.objects.create(user=user, uid="04A23BC1")
    res = gql_client.query(USER_BY_CARD, {"uid": uid})
    assert not res.errors
    assert res.data["userByCard"] is None


def test_all_cards_needs_no_login(user, gql_client):
    Card.objects.create(user=user, uid="04A23BC1", label="Studentkort")
    res = gql_client.query(ALL_CARDS)
    assert res.data["allCards"] == [
        {"id": str(Card.objects.get().id), "uid": "04A23BC1", "label": "Studentkort", "user": {"id": str(user.id)}}
    ]


def test_viewer_is_gone(db, gql_client):  # noqa: ARG001
    """The app has no login: nginx decides who reaches it."""
    res = gql_client.query("query { viewer { username } }", assert_no_errors=False)
    assert res.errors


def test_register_card(user, gql_client):
    res = gql_client.query(REGISTER_CARD, {"uid": "04:a2:3b:c1", "userId": str(user.id), "label": " Studentkort "})
    card = res.data["registerCard"]["card"]
    assert card["uid"] == "04A23BC1"
    assert card["label"] == "Studentkort"
    assert card["user"]["id"] == str(user.id)


def test_register_second_card_for_same_user(user, gql_client):
    Card.objects.create(user=user, uid="AAAA")
    res = gql_client.query(REGISTER_CARD, {"uid": "BBBB", "userId": str(user.id), "label": ""})
    assert "card" in res.data["registerCard"]
    assert user.cards.count() == 2


def test_register_card_already_taken(user, gql_client):
    Card.objects.create(user=user, uid="04A23BC1")
    other = DjangoUser.objects.create_user(username="other")
    UserProfile.objects.create(user=other)
    res = gql_client.query(REGISTER_CARD, {"uid": "04a23bc1", "userId": str(other.id), "label": ""})
    assert "Test User" in res.data["registerCard"]["message"]
    assert Card.objects.get().user == user


@pytest.mark.parametrize(
    ("uid", "user_id", "field"),
    [("", None, "uid"), (" : ", None, "uid"), ("AAAA", "999", "user_id"), ("AAAA", "nope", "user_id")],
)
def test_register_card_invalid(user, gql_client, uid, user_id, field):
    res = gql_client.query(REGISTER_CARD, {"uid": uid, "userId": user_id or str(user.id), "label": ""})
    assert res.data["registerCard"]["fields"] == [{"field": field}]


def test_delete_card(user, gql_client):
    card = Card.objects.create(user=user, uid="AAAA")
    res = gql_client.query(DELETE_CARD, {"cardId": str(card.id)})
    assert res.data["deleteCard"] == {"id": str(card.id)}
    assert not Card.objects.exists()

    res = gql_client.query(DELETE_CARD, {"cardId": str(card.id)})
    assert res.data["deleteCard"]["message"] == "Fant ikke kortet."
    res = gql_client.query(DELETE_CARD, {"cardId": "nope"})
    assert res.data["deleteCard"]["message"] == "Fant ikke kortet."


SET_BARCODE = """
mutation SetBarcode($productId: ID!, $barcode: String!, $replace: Boolean!) {
  setProductBarcode(productId: $productId, barcode: $barcode, replace: $replace) {
    ... on SetProductBarcodeSuccess { product { id barcode } previousProduct { id barcode } }
    ... on FormErrors { message fields { field } }
  }
}
"""


def set_barcode(client, product_id, barcode, *, replace=False):
    variables = {"productId": str(product_id), "barcode": barcode, "replace": replace}
    return client.query(SET_BARCODE, variables).data["setProductBarcode"]


def test_set_barcode(product, gql_client):
    result = set_barcode(gql_client, product.id, " 7037120018601\n")
    assert result == {"product": {"id": str(product.id), "barcode": "7037120018601"}, "previousProduct": None}


def test_clear_barcode(product, gql_client):
    product.barcode = "7037120018601"
    product.save()
    assert set_barcode(gql_client, product.id, "")["product"]["barcode"] == ""


def test_set_barcode_taken(product, gql_client):
    other = Product.objects.create(name="isbjørn", sale_price_ext=1, sale_price_int=1, barcode="7037120018601")
    result = set_barcode(gql_client, product.id, "7037120018601")
    assert result["message"] == "Strekkoden hører allerede til isbjørn."
    other.refresh_from_db()
    assert other.barcode == "7037120018601"


def test_set_barcode_replace_moves_it(product, gql_client):
    other = Product.objects.create(name="isbjørn", sale_price_ext=1, sale_price_int=1, barcode="7037120018601")
    result = set_barcode(gql_client, product.id, "7037120018601", replace=True)
    assert result["product"]["barcode"] == "7037120018601"
    assert result["previousProduct"] == {"id": str(other.id), "barcode": ""}


def test_set_barcode_unknown_product(db, gql_client):  # noqa: ARG001
    assert set_barcode(gql_client, "999", "1234")["fields"] == [{"field": "product_id"}]
    assert set_barcode(gql_client, "nope", "1234")["fields"] == [{"field": "product_id"}]


CREATE_WITH_CARD = """
mutation Create($input: UserInput!, $cardUid: String!, $cardLabel: String!) {
  createUser(input: $input, cardUid: $cardUid, cardLabel: $cardLabel) { id firstName }
}
"""


def create_with_card(client, uid, label=""):
    person = {"email": "new@example.com", "firstName": "New", "lastName": "Person"}
    return client.query(CREATE_WITH_CARD, {"input": person, "cardUid": uid, "cardLabel": label}, assert_no_errors=False)


def test_create_user_with_card(db, gql_client):  # noqa: ARG001
    res = create_with_card(gql_client, "04:a2:3b:c1", " Studentkort ")
    assert not res.errors
    card = Card.objects.get()
    assert card.uid == "04A23BC1"
    assert card.label == "Studentkort"
    assert str(card.user_id) == res.data["createUser"]["id"]


def test_create_user_without_card_needs_no_login(db, gql_client):  # noqa: ARG001
    assert not create_with_card(gql_client, " ").errors
    assert DjangoUser.objects.filter(username="new@example.com").exists()
    assert not Card.objects.exists()


def test_create_user_with_a_taken_card_creates_nobody(user, gql_client):
    Card.objects.create(uid="04A23BC1", user=user)
    error = create_with_card(gql_client, "04a23bc1").errors[0]
    assert error["extensions"]["code"] == "CARD_TAKEN"
    assert "Test User" in error["message"]
    assert not DjangoUser.objects.filter(username="new@example.com").exists()
