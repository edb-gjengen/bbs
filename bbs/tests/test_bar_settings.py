import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission

from bbs.models import BarSettings

CHANGELIST = "/admin/bbs/barsettings/"
CHANGE = "/admin/bbs/barsettings/1/change/"


@pytest.mark.django_db
def test_defaults_until_saved():
    assert BarSettings.current().bong_value == 50
    assert not BarSettings.objects.exists()


@pytest.mark.django_db
def test_there_is_only_one_row():
    BarSettings(bong_value=60).save()
    BarSettings(bong_value=70).save()
    assert list(BarSettings.objects.values_list("pk", "bong_value")) == [(1, 70)]
    assert BarSettings.current().bong_value == 70


@pytest.fixture
def admin_client_logged_in(client):
    client.force_login(get_user_model().objects.create_superuser(username="boss"))
    return client


@pytest.mark.django_db
def test_admin_goes_straight_to_the_settings(admin_client_logged_in):
    response = admin_client_logged_in.get(CHANGELIST)
    assert response.status_code == 302
    assert response.url == CHANGE


@pytest.mark.django_db
def test_admin_changes_the_bong_value(admin_client_logged_in, gql_client):
    admin_client_logged_in.get(CHANGELIST)
    response = admin_client_logged_in.post(
        CHANGE,
        {"report_time": "08:00", "menu_sort": "price", "saldo_max": "5000", "vipps_minimum": "200", "bong_value": "60"},
    )
    assert response.status_code == 302
    assert BarSettings.current().bong_value == 60
    assert gql_client.query("{ bongValue }").data == {"bongValue": 60}


@pytest.mark.django_db
def test_admin_chooses_how_the_menu_writes_prices(admin_client_logged_in, gql_client):
    assert gql_client.query("{ menuPriceDash }").data == {"menuPriceDash": False}
    admin_client_logged_in.get(CHANGELIST)
    admin_client_logged_in.post(
        CHANGE,
        {
            "report_time": "08:00",
            "menu_sort": "price",
            "saldo_max": "5000",
            "vipps_minimum": "200",
            "bong_value": "50",
            "menu_price_dash": "on",
        },
    )
    assert gql_client.query("{ menuPriceDash }").data == {"menuPriceDash": True}


@pytest.mark.django_db
def test_admin_chooses_what_is_on_the_menu(admin_client_logged_in, gql_client):
    query = "{ menuTitle menuFlags menuIcons menuGrouped }"
    shown = {"menuTitle": True, "menuFlags": True, "menuIcons": True, "menuGrouped": False}
    assert gql_client.query(query).data == shown
    admin_client_logged_in.get(CHANGELIST)
    # A box that isn't ticked isn't sent
    admin_client_logged_in.post(
        CHANGE,
        {
            "report_time": "08:00",
            "menu_sort": "price",
            "saldo_max": "5000",
            "vipps_minimum": "200",
            "bong_value": "50",
            "menu_grouped": "on",
        },
    )
    assert gql_client.query(query).data == {name: not value for name, value in shown.items()}


@pytest.mark.django_db
def test_admin_chooses_the_order_of_the_menu(admin_client_logged_in, gql_client):
    assert gql_client.query("{ menuSort }").data == {"menuSort": "PRICE"}
    admin_client_logged_in.get(CHANGELIST)
    response = admin_client_logged_in.post(
        CHANGE,
        {"report_time": "08:00", "menu_sort": "name", "saldo_max": "5000", "vipps_minimum": "200", "bong_value": "50"},
    )
    assert response.status_code == 302
    assert gql_client.query("{ menuSort }").data == {"menuSort": "NAME"}


@pytest.mark.django_db
def test_admin_refuses_a_bong_worth_nothing(admin_client_logged_in):
    admin_client_logged_in.get(CHANGELIST)
    response = admin_client_logged_in.post(
        CHANGE,
        {"report_time": "08:00", "menu_sort": "price", "saldo_max": "5000", "vipps_minimum": "200", "bong_value": "0"},
    )
    assert response.status_code == 200  # the form again, with the error
    assert BarSettings.current().bong_value == 50


@pytest.mark.django_db
def test_admin_cannot_add_or_delete(admin_client_logged_in):
    admin_client_logged_in.get(CHANGELIST)
    assert admin_client_logged_in.get("/admin/bbs/barsettings/add/").status_code == 403
    assert admin_client_logged_in.get("/admin/bbs/barsettings/1/delete/").status_code == 403


@pytest.mark.django_db
def test_staff_need_permission(client):
    staff = get_user_model().objects.create_user(username="bartender", is_staff=True)
    client.force_login(staff)
    assert client.get(CHANGELIST).status_code == 403
    assert not BarSettings.objects.exists()

    staff.user_permissions.add(Permission.objects.get(codename="change_barsettings"))
    staff = get_user_model().objects.get(pk=staff.pk)  # drop the cached permissions
    client.force_login(staff)
    assert client.get(CHANGELIST).url == CHANGE


@pytest.mark.django_db
def test_admin_changes_the_vipps_minimum(admin_client_logged_in, gql_client):
    assert gql_client.query("{ vippsMinimum }").data == {"vippsMinimum": 200}
    admin_client_logged_in.get(CHANGELIST)
    admin_client_logged_in.post(
        CHANGE,
        {"report_time": "08:00", "menu_sort": "price", "bong_value": "50", "saldo_max": "5000", "vipps_minimum": "150"},
    )
    assert gql_client.query("{ vippsMinimum }").data == {"vippsMinimum": 150}


@pytest.mark.django_db
def test_admin_changes_the_maximum_balance(admin_client_logged_in, gql_client):
    assert gql_client.query("{ saldoMax }").data == {"saldoMax": 5000}
    admin_client_logged_in.get(CHANGELIST)
    admin_client_logged_in.post(
        CHANGE,
        {"report_time": "08:00", "menu_sort": "price", "bong_value": "50", "saldo_max": "3000", "vipps_minimum": "200"},
    )
    assert gql_client.query("{ saldoMax }").data == {"saldoMax": 3000}
