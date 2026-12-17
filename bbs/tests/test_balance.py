import importlib
from decimal import Decimal

import pytest
from django.contrib.auth.models import User as DjangoUser
from django.test import Client
from django.urls import clear_url_caches

import bbs.urls
from bbs.models import UserProfile
from bbs.views.balance import MAX_MATCHES, MINUS_SIGN, NO_BREAK_SPACE, format_balance


def make_person(first_name: str, last_name: str, balance: Decimal | int = 0, **kwargs) -> DjangoUser:
    user = DjangoUser.objects.create_user(
        username=f"{first_name}-{last_name}-{DjangoUser.objects.count()}",
        first_name=first_name,
        last_name=last_name,
        **kwargs,
    )
    UserProfile.objects.create(user=user, balance=balance)
    return user


def search(client: Client, query: str | None = None):
    response = client.get("/saldo", {"q": query} if query is not None else {})
    assert response.status_code == 200
    return response.content.decode()


@pytest.mark.django_db
def test_anyone_can_open_it_without_a_login(client: Client):
    response = client.get("/saldo")

    assert response.status_code == 200
    assert "Sjekk saldo" in response.content.decode()
    assert "no-store" in response["Cache-Control"]
    assert 'name="robots" content="noindex"' in response.content.decode()


@pytest.mark.django_db
def test_lists_nobody_without_a_search(client: Client):
    make_person("Ada", "Lovelace", 123)

    for query in (None, "", "   "):
        page = search(client, query)
        assert "Lovelace" not in page
        assert "123" not in page


@pytest.mark.django_db
def test_refuses_short_searches(client: Client):
    make_person("Al", "Lo", 50)

    page = search(client, "Al")

    assert "Skriv minst 3 tegn" in page
    assert "50,00" not in page


@pytest.mark.django_db
def test_finds_by_first_and_last_name(client: Client):
    make_person("Ada", "Lovelace", 123)
    make_person("Ada", "Byron", 7)

    page = search(client, "  ada   love ")

    assert "Ada Lovelace" in page
    assert f"123,00{NO_BREAK_SPACE}kr" in page
    assert "Byron" not in page


@pytest.mark.django_db
def test_finds_norwegian_letters_in_any_case(client: Client):
    make_person("Åse", "Ødegård", 40)

    assert "Åse Ødegård" in search(client, "åse ØDEG")


@pytest.mark.django_db
def test_says_so_when_nobody_matches(client: Client):
    assert "Fant ingen" in search(client, "Nobody")


@pytest.mark.django_db
def test_shows_none_when_too_many_match(client: Client):
    for number in range(MAX_MATCHES + 1):
        make_person("Ola", f"Nordmann{number}", number)

    page = search(client, "Ola")

    assert "Mer enn" in page
    assert "Nordmann" not in page


@pytest.mark.django_db
def test_shows_up_to_the_limit(client: Client):
    for number in range(MAX_MATCHES):
        make_person("Ola", f"Nordmann{number}", number)

    page = search(client, "Ola")

    assert page.count("Nordmann") == MAX_MATCHES


@pytest.mark.django_db
def test_leaves_out_logins_without_a_profile_and_inactive_people(client: Client):
    DjangoUser.objects.create_user(username="admin", first_name="Admin", last_name="Person")
    make_person("Admina", "Gone", 5, is_active=False)

    page = search(client, "Admin")

    assert "Fant ingen" in page


@pytest.mark.django_db
def test_escapes_names(client: Client):
    make_person("<script>", "Hacker", 1)

    page = search(client, "Hacker")

    assert "<script>" not in page
    assert "&lt;script&gt;" in page


@pytest.mark.parametrize(
    ("amount", "expected"),
    [
        (Decimal(0), "0,00 kr"),
        (Decimal("12.5"), "12,50 kr"),
        (Decimal("1234.5"), "1 234,50 kr"),
        (Decimal("-1234567.89"), "-1 234 567,89 kr"),
    ],
)
def test_format_balance(amount, expected):
    """Written with plain spaces and a hyphen here; the page has non-breaking spaces and a minus sign."""
    expected = expected.replace(" ", NO_BREAK_SPACE).replace("-", MINUS_SIGN)
    assert format_balance(amount) == expected


@pytest.mark.django_db
def test_served_at_the_root_in_production(client: Client, settings):
    """In production any other path is a frontend route; this one must reach Django, outside api/."""
    settings.DEBUG = False
    settings.BBS_API_PREFIX = "api/"
    clear_url_caches()
    importlib.reload(bbs.urls)
    try:
        make_person("Ada", "Lovelace", 1)
        response = client.get("/saldo", {"q": "Lovelace"})
        assert response.status_code == 200
        assert "Ada Lovelace" in response.content.decode()
    finally:
        settings.DEBUG = True
        settings.BBS_API_PREFIX = ""
        clear_url_caches()
        importlib.reload(bbs.urls)
