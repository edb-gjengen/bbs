from decimal import Decimal

import pytest

from bbs.models import InventoryTransaction, Order, OrderLine, Product, Transaction, UserProfile


def test_types_and_volumes_are_edited_in_the_product_list(admin_client):
    borg = Product.objects.create(name="Borg", sale_price_int=30, sale_price_ext=35, barcode="123", inventory_amount=7)
    popcorn = Product.objects.create(name="Popcorn", sale_price_int=20, sale_price_ext=25)
    response = admin_client.post(
        "/admin/bbs/product/",
        {
            "form-TOTAL_FORMS": 2,
            "form-INITIAL_FORMS": 2,
            "form-0-id": borg.id,
            "form-0-product_type": "flaske",
            "form-0-volume_liter": "0.275",
            "form-1-id": popcorn.id,
            "form-1-product_type": "snacks",
            "form-1-volume_liter": "",
            "_save": "Save",
        },
    )
    assert response.status_code == 302

    borg.refresh_from_db()
    popcorn.refresh_from_db()
    assert (borg.product_type, str(borg.volume_liter)) == ("flaske", "0.275")
    assert (borg.barcode, borg.inventory_amount) == ("123", 7)
    assert (popcorn.product_type, popcorn.volume_liter) == ("snacks", None)


def test_the_admin_is_in_english_and_the_api_in_norwegian(admin_client):
    Product.objects.create(name="Carlsberg", sale_price_int=30, sale_price_ext=35, country="DK", product_type="boks")
    page = admin_client.get("/admin/bbs/product/").content.decode()
    for english in ("Select product to change", "Show counts", "Denmark", "Can", "For sale"):
        assert english in page
    assert "Danmark" not in page

    query = {"query": "{ allProducts { country { name } } }"}
    response = admin_client.post("/graphql/", query, content_type="application/json")
    assert response.json()["data"]["allProducts"] == [{"country": {"name": "Danmark"}}]


def balance(user):
    return UserProfile.objects.get(user=user).balance


def stock(product):
    return Product.objects.get(pk=product.pk).inventory_amount


def delete(admin_client, obj):
    model = type(obj).__name__.lower()
    response = admin_client.post(f"/admin/bbs/{model}/{obj.pk}/delete/", {"post": "yes"})
    assert response.status_code == 302


def delete_in_list(admin_client, *objs):
    model = type(objs[0]).__name__.lower()
    data = {"action": "delete_selected", "_selected_action": [obj.pk for obj in objs], "post": "yes"}
    assert admin_client.post(f"/admin/bbs/{model}/", data).status_code == 302


@pytest.mark.parametrize(("method", "paid_back"), [("saldo", 60), ("kontant", 0), ("vipps", 0)])
def test_deleting_an_order_undoes_it(admin_client, user, product, method, paid_back):
    order = Order.objects.create(customer=user, order_sum=60, payment_method=method)
    OrderLine.objects.create(order=order, product=product, amount=2, unit_price=30)
    delete(admin_client, order)
    assert not Order.objects.exists()
    assert not OrderLine.objects.exists()
    assert balance(user) == 10 + paid_back
    assert stock(product) == 2


def test_deleting_several_orders_undoes_them_all(admin_client, user, product):
    orders = []
    for amount in (1, 2):
        order = Order.objects.create(customer=user, order_sum=30 * amount)
        OrderLine.objects.create(order=order, product=product, amount=amount, unit_price=30)
        orders.append(order)
    external = Order.objects.create(order_sum=35, payment_method="kontant")
    OrderLine.objects.create(order=external, product=product, amount=1, unit_price=35)
    delete_in_list(admin_client, *orders, external)
    assert balance(user) == 100
    assert stock(product) == 4


def test_orders_can_be_read_but_not_changed(admin_client, order):
    page = admin_client.get(f"/admin/bbs/order/{order.pk}/change/")
    assert page.status_code == 200
    assert b"borg" in page.content
    assert admin_client.post(f"/admin/bbs/order/{order.pk}/change/", {"order_sum": 1}).status_code == 403
    assert admin_client.get("/admin/bbs/order/add/").status_code == 403


def test_deposits_count_on_the_balance(admin_client, user):
    data = {"user": user.pk, "amount": "100"}
    assert admin_client.post("/admin/bbs/transaction/add/", data).status_code == 302
    assert balance(user) == 110
    delete(admin_client, Transaction.objects.get())
    assert balance(user) == 10


def test_inventory_transactions_count_in_the_stock(admin_client, user, product):
    data = {"user": user.pk, "product": product.pk, "amount": 6, "unit_price": "20", "pack_size": 6}
    assert admin_client.post("/admin/bbs/inventorytransaction/add/", data).status_code == 302
    assert stock(product) == 6

    purchase = InventoryTransaction.objects.get()
    corrected = {"user": user.pk, "amount": 600, "unit_price": "19.9", "pack_size": 6}
    response = admin_client.post(f"/admin/bbs/inventorytransaction/{purchase.pk}/change/", corrected)
    assert response.status_code == 302
    purchase.refresh_from_db()
    assert (purchase.amount, purchase.unit_price) == (6, Decimal("19.9"))
    assert stock(product) == 6

    delete_in_list(admin_client, purchase)
    assert stock(product) == 0


def test_people_and_products_with_a_history_are_kept(admin_client, user, product):
    order = Order.objects.create(customer=user, order_sum=30)
    OrderLine.objects.create(order=order, product=product, amount=1, unit_price=30)
    for path in (f"/admin/auth/user/{user.pk}/delete/", f"/admin/bbs/product/{product.pk}/delete/"):
        assert b"protected" in admin_client.get(path).content
        admin_client.post(path, {"post": "yes"})
    assert UserProfile.objects.filter(user=user).exists()
    assert OrderLine.objects.count() == 1


def test_a_person_without_a_history_can_be_deleted(admin_client, user):
    admin_client.post(f"/admin/auth/user/{user.pk}/delete/", {"post": "yes"})
    assert not UserProfile.objects.filter(user=user).exists()
