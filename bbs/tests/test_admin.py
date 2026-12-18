from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from bbs.admin import PersonChangeForm, UserProfileForm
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
    data = {
        "user": user.pk,
        "product": product.pk,
        "amount": 6,
        "unit_price": "20",
        "pack_size": 6,
        "bought_on": "2026-01-31",
    }
    assert admin_client.post("/admin/bbs/inventorytransaction/add/", data).status_code == 302
    assert stock(product) == 6

    purchase = InventoryTransaction.objects.get()
    corrected = {"user": user.pk, "amount": 600, "unit_price": "19.9", "pack_size": 6, "bought_on": "2026-01-31"}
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


def open_form(admin_client, url):
    """What the browser would send back if the form were saved as it is."""
    form = admin_client.get(url).context["adminform"].form
    fields = {}
    for bound in form:
        value = bound.value()
        if value is not None and value is not False and not (hasattr(value, "name") and not value):
            fields[bound.html_name] = value
        if bound.field.show_hidden_initial:
            fields[bound.html_initial_name] = value
    return fields


def test_saving_a_product_keeps_what_was_sold_meanwhile(admin_client):
    borg = Product.objects.create(name="Borg", sale_price_int=30, sale_price_ext=35, inventory_amount=5, active=True)
    url = f"/admin/bbs/product/{borg.id}/change/"
    form = open_form(admin_client, url)
    Product.objects.get(pk=borg.pk).adjust_inventory(-5)

    assert admin_client.post(url, {**form, "sale_price_int": "32"}).status_code == 302
    borg.refresh_from_db()
    assert (borg.sale_price_int, borg.inventory_amount, borg.active) == (32, 0, False)


def test_the_stock_can_still_be_corrected_in_the_admin(admin_client):
    borg = Product.objects.create(name="Borg", sale_price_int=30, sale_price_ext=35, inventory_amount=5, active=True)
    url = f"/admin/bbs/product/{borg.id}/change/"
    form = open_form(admin_client, url)
    form.pop("active")

    assert admin_client.post(url, {**form, "inventory_amount": "9"}).status_code == 302
    borg.refresh_from_db()
    assert (borg.inventory_amount, borg.active) == (9, False)


def test_ticking_always_in_stock_puts_it_for_sale(admin_client):
    # Sold out on paper
    shot = Product.objects.create(name="Shot", sale_price_int=20, sale_price_ext=25, inventory_amount=0, active=False)
    url = f"/admin/bbs/product/{shot.id}/change/"
    form = open_form(admin_client, url)

    assert admin_client.post(url, {**form, "always_in_stock": "on"}).status_code == 302
    shot.refresh_from_db()
    assert (shot.always_in_stock, shot.active) == (True, True)


def test_always_in_stock_can_be_ticked_while_taking_it_out_of_sale(admin_client):
    shot = Product.objects.create(name="Shot", sale_price_int=20, sale_price_ext=25, inventory_amount=0, active=True)
    url = f"/admin/bbs/product/{shot.id}/change/"
    form = open_form(admin_client, url)
    form.pop("active")

    assert admin_client.post(url, {**form, "always_in_stock": "on"}).status_code == 302
    shot.refresh_from_db()
    assert (shot.always_in_stock, shot.active) == (True, False)


def test_saving_a_profile_keeps_what_was_spent_meanwhile(admin_client, user):
    url = f"/admin/bbs/userprofile/{user.profile.pk}/change/"
    form = open_form(admin_client, url)
    UserProfile.adjust_balance(user, Decimal(-7))

    picture = "https://example.com/me.png"
    assert admin_client.post(url, {**form, "image": picture}).status_code == 302
    assert (balance(user), UserProfile.objects.get(user=user).image) == (3, picture)

    assert admin_client.post(url, {**open_form(admin_client, url), "balance": "50.5"}).status_code == 302
    assert balance(user) == Decimal("50.5")


def test_vipps_recipients_are_ticked_on_the_profile(admin_client, user):
    url = f"/admin/bbs/userprofile/{user.profile.pk}/change/"
    form = open_form(admin_client, url)
    form.pop("vipps_recipient", None)

    def is_recipient():
        return UserProfile.objects.get(user=user).vipps_recipient

    assert admin_client.post(url, {**form, "vipps_recipient": "on"}).status_code == 302
    assert (is_recipient(), balance(user)) == (True, 10)
    # A box that isn't ticked is left out of what the browser sends
    assert admin_client.post(url, form).status_code == 302
    assert is_recipient() is False


def test_the_buyer_is_the_one_registering_unless_chosen(admin_client, user, product):
    data = {"user": user.pk, "product": product.pk, "amount": 6, "unit_price": "20", "pack_size": 6}
    data |= {"bought_by": "", "bought_on": "2026-01-31"}
    assert admin_client.post("/admin/bbs/inventorytransaction/add/", data).status_code == 302
    purchase = InventoryTransaction.objects.get()
    assert (purchase.bought_by, str(purchase.bought_on)) == (user, "2026-01-31")


def test_prices_have_two_decimals_in_the_admin(admin_client, user, product):
    order = Order.objects.create(customer=user, order_sum=40)
    OrderLine.objects.create(order=order, product=product, amount=1, unit_price=Decimal("24.95"))
    deposit = Transaction.objects.create(user=user, amount=300)
    for page, price in (
        ("order/", "40.00 kr"),
        (f"order/{order.pk}/change/", "24.95"),
        ("transaction/", "300.00 kr"),
        (f"transaction/{deposit.pk}/change/", "300.00"),
        (f"userprofile/{user.profile.pk}/change/", 'value="10.00"'),
        (f"product/{product.pk}/change/", 'value="30.00"'),
    ):
        assert price in admin_client.get(f"/admin/bbs/{page}").content.decode(), page


def test_the_unit_price_is_shown_rounded_but_kept_exact(admin_client, user, product):
    exact = Decimal("19.9833")
    purchase = InventoryTransaction.objects.create(user=user, product=product, amount=6, pack_size=6, unit_price=exact)
    assert "(19.98 kr each)" in admin_client.get("/admin/bbs/inventorytransaction/").content.decode()

    url = f"/admin/bbs/inventorytransaction/{purchase.pk}/change/"
    page = admin_client.get(url).content.decode()
    assert 'value="19.98"' in page
    assert "19.9833" not in page

    form = {"user": user.pk, "bought_by": user.pk, "bought_on": "2026-01-31", "pack_size": 6, "unit_price": "19.98"}
    for changes, unit_price in (({"comment": "Receipt 12"}, exact), ({"unit_price": "21.5"}, Decimal("21.5"))):
        assert admin_client.post(url, form | changes).status_code == 302
        purchase.refresh_from_db()
        assert purchase.unit_price == unit_price


def test_a_product_can_cost_kroner_and_ore(admin_client, product):
    url = f"/admin/bbs/product/{product.pk}/change/"
    assert admin_client.post(url, {**open_form(admin_client, url), "sale_price_int": "24.95"}).status_code == 302
    product.refresh_from_db()
    assert product.sale_price_int == Decimal("24.95")


def test_someone_who_gets_an_email_gets_a_picture(admin_client, django_user_model):
    person = django_user_model.objects.create_user("kari-abc234", first_name="Kari")
    profile = UserProfile.objects.create(user=person, balance=50)
    form = {
        "username": person.username,
        "first_name": "Kari",
        "email": "kari@example.test",
        "is_active": "on",
        "date_joined_0": "2026-01-01",
        "date_joined_1": "10:00:00",
    }
    assert admin_client.post(f"/admin/auth/user/{person.pk}/change/", form).status_code == 302
    profile.refresh_from_db()
    assert profile.image.startswith("https://www.gravatar.com/avatar/")
    assert profile.balance == 50

    # A picture chosen by hand stays
    UserProfile.objects.update(image="https://example.test/kari.jpg")
    admin_client.post(f"/admin/auth/user/{person.pk}/change/", form | {"email": "other@example.test"})
    profile.refresh_from_db()
    assert profile.image == "https://example.test/kari.jpg"


def person_form(person, first_name, last_name):
    data = {
        "username": person.username,
        "first_name": first_name,
        "last_name": last_name,
        "date_joined": "2026-01-01 00:00",
    }
    return PersonChangeForm(instance=person, data=data)


def test_a_person_cannot_be_renamed_to_someone_elses_name(user):
    other = get_user_model().objects.create_user(username="other", first_name="Kari", last_name="Nordmann")
    UserProfile.objects.create(user=other)
    form = person_form(other, "test", " USER ")
    assert not form.is_valid()
    assert "already has this name" in str(form.errors["last_name"])
    # Their own name is theirs to keep
    assert person_form(user, "Test", "User").is_valid(), person_form(user, "Test", "User").errors


def test_an_admin_login_can_have_any_name(user):  # noqa: ARG001
    login = get_user_model().objects.create_user(username="boss")
    assert person_form(login, "Test", "User").is_valid()


def test_nobody_gets_a_balance_with_a_name_that_is_taken(user):  # noqa: ARG001
    twin = get_user_model().objects.create_user(username="twin", first_name="Test", last_name="User")
    form = UserProfileForm(data={"user": twin.pk, "balance": "0"})
    assert not form.is_valid()
    assert "already has this name" in str(form.errors["user"])
