import json
import re
import threading
import urllib.error
from datetime import datetime, time, timedelta
from decimal import Decimal
from email.parser import BytesParser
from email.policy import HTTP
from zoneinfo import ZoneInfo

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone

from bbs import morning_report as report_module
from bbs.models import BarSettings, MorningReport, Order, OrderLine, PaymentMethod, Product, Transaction
from bbs.morning_report import kr, morning_report, send_due_report

WEBHOOK = "https://discord.com/api/webhooks/1/secret"
MORNING = datetime(2026, 12, 18, 8, 0, tzinfo=ZoneInfo("Europe/Oslo"))


def _order(product, amount, *, at, payment_method=PaymentMethod.SALDO, bonger=0, customer=None):  # noqa: PLR0913
    price = product.sale_price_ext
    order = Order.objects.create(
        customer=customer,
        order_sum=price * (amount - bonger),
        bong_sum=price * bonger,
        payment_method=payment_method,
    )
    OrderLine.objects.create(order=order, product=product, amount=amount, unit_price=price, bonger=bonger)
    Order.objects.filter(pk=order.pk).update(created=at)
    return order


@pytest.fixture
def sent(monkeypatch):
    """What the report would have posted: each request's link, JSON and files by name."""
    requests = []

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def urlopen(request, timeout):  # noqa: ARG001
        content_type = request.get_header("Content-type").encode()
        form = BytesParser(policy=HTTP).parsebytes(b"Content-Type: " + content_type + b"\r\n\r\n" + request.data)
        parts = {part.get_param("name", header="content-disposition"): part for part in form.iter_parts()}
        payload = json.loads(parts.pop("payload_json").get_payload(decode=True))
        files = {part.get_filename(): part.get_payload(decode=True) for part in parts.values()}
        requests.append((request.full_url, payload, files))
        return Response()

    monkeypatch.setattr(report_module.urllib.request, "urlopen", urlopen)
    return requests


def test_kr():
    assert kr(Decimal(1500)) == "1\u00a0500\u00a0kr"
    assert kr(Decimal("24.95")) == "24,95\u00a0kr"
    assert kr(0) == "0\u00a0kr"


@pytest.mark.django_db
def test_no_report_without_sales_in_the_last_24_hours(product, user):
    _order(product, 1, at=MORNING - timedelta(hours=25))
    Transaction.objects.create(user=user, amount=100)
    assert morning_report(MORNING) is None


@pytest.mark.django_db
def test_report_of_the_night(product, user):
    Product.objects.filter(pk=product.pk).update(inventory_amount=10)
    hansa = Product.objects.create(name="Hansa *pils*", sale_price_ext=40, sale_price_int=35, inventory_amount=0)
    _order(product, 3, at=MORNING - timedelta(hours=10, minutes=56), customer=user)
    _order(hansa, 2, at=MORNING - timedelta(hours=6), payment_method=PaymentMethod.VIPPS)
    _order(product, 2, at=MORNING - timedelta(hours=5, minutes=47), payment_method=PaymentMethod.KONTANT, bonger=1)
    _order(product, 9, at=MORNING - timedelta(hours=30))
    deposit = Transaction.objects.create(user=user, amount=500)
    Transaction.objects.filter(pk=deposit.pk).update(created=MORNING - timedelta(hours=9))

    first = (MORNING - timedelta(hours=10, minutes=56)).timestamp()
    last = (MORNING - timedelta(hours=5, minutes=47)).timestamp()
    report = morning_report(MORNING)
    embed = report.embed
    assert embed["title"] == "Salg siste døgn"
    assert embed["author"] == {"name": "Biceps Bar System", "icon_url": "attachment://bbs.png"}
    assert embed["thumbnail"] == {"url": "attachment://bbs.png"}
    assert embed["footer"] == {"text": "Fra 17. desember kl. 08:00 til 18. desember kl. 08:00"}
    assert "timestamp" not in embed
    assert {field["name"]: field["inline"] for field in embed["fields"]} == {
        "Solgt for": True,
        "Kjøp": True,
        "Varer": True,
        "Betalt med": False,
        "Mest solgt": False,
        "Første og siste kjøp": True,
        "Innskudd": True,
        "Tomt": False,
    }
    assert {field["name"]: field["value"] for field in embed["fields"]} == {
        "Solgt for": "255\u00a0kr",
        "Kjøp": "3",
        "Varer": "7",
        "Betalt med": "**Saldo:** 105\u00a0kr, 1 kjøp\n**Kontant:** 35\u00a0kr, 1 kjøp\n**Vipps:** 80\u00a0kr, 1 kjøp\n"
        "**Bonger:** 35\u00a0kr, 1 bong",
        "Mest solgt": "**5** borg\n**2** Hansa \\*pils\\*",
        # 21:04 and 02:13, which Discord shows in each reader's time zone
        "Første og siste kjøp": f"<t:{first:.0f}:t> og <t:{last:.0f}:t>",
        "Innskudd": "1, til sammen 500\u00a0kr",
        "Tomt": "Hansa \\*pils\\*",
    }
    assert list(report.files) == ["bbs.png"]


@pytest.mark.django_db
def test_what_is_always_in_stock_is_never_empty(product):
    Product.objects.filter(pk=product.pk).update(inventory_amount=0, always_in_stock=True)
    _order(product, 2, at=MORNING - timedelta(hours=3))
    assert "Tomt" not in {field["name"] for field in morning_report(MORNING).embed["fields"]}


@pytest.mark.django_db
def test_the_logo_is_uploaded_with_the_report(product, sent):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=timezone.now() - timedelta(hours=2))
    call_command("send_morning_report")

    [(_, payload, files)] = sent
    assert payload["attachments"] == [{"id": 0, "filename": "bbs.png"}]
    assert files["bbs.png"].startswith(b"\x89PNG")


@pytest.mark.parametrize(
    ("moment", "written"),
    [
        (datetime(2026, 1, 5, 8, 0, tzinfo=ZoneInfo("Europe/Oslo")), "5. januar kl. 08:00"),
        # Summer time, from UTC
        (datetime(2026, 6, 30, 22, 5, tzinfo=ZoneInfo("UTC")), "1. juli kl. 00:05"),
    ],
)
def test_dates_in_the_footer(moment, written):
    assert report_module._when(moment) == written  # noqa: SLF001


@pytest.mark.django_db
def test_purchases_paid_with_bonger_alone(product):
    _order(product, 2, at=MORNING - timedelta(hours=1), payment_method=PaymentMethod.BONG, bonger=2)
    [paid] = [field["value"] for field in morning_report(MORNING).embed["fields"] if field["name"] == "Betalt med"]
    assert paid.split("\n")[:4] == [
        "**Saldo:** 0\u00a0kr, 0 kjøp",
        "**Kontant:** 0\u00a0kr, 0 kjøp",
        "**Vipps:** 0\u00a0kr, 0 kjøp",
        "**Bonger:** 70\u00a0kr, 2 bonger",
    ]


@pytest.mark.django_db
def test_a_long_field_is_cut_short():
    long_name = "x" * 600
    for name in ("a", "b"):
        _order(
            Product.objects.create(name=name + long_name, sale_price_ext=1, sale_price_int=1),
            1,
            at=MORNING - timedelta(hours=1),
        )
    [sold_out] = [field for field in morning_report(MORNING).embed["fields"] if field["name"] == "Tomt"]
    assert len(sold_out["value"]) == 1024
    assert sold_out["value"].endswith("…")


@pytest.mark.django_db
def test_command_posts_the_report(product, sent):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=timezone.now() - timedelta(hours=2))

    call_command("send_morning_report")

    [(url, body, _)] = sent
    assert url == WEBHOOK
    [embed] = body["embeds"]
    assert embed["title"] == "Salg siste døgn"
    assert body["allowed_mentions"] == {"parse": []}


@pytest.mark.django_db
def test_command_sends_nothing_without_sales(product, sent):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=timezone.now() - timedelta(hours=25))
    call_command("send_morning_report")
    assert sent == []


@pytest.mark.django_db
def test_command_sends_nothing_without_a_webhook(product, sent):
    _order(product, 1, at=timezone.now() - timedelta(hours=2))
    call_command("send_morning_report")
    assert sent == []


@pytest.mark.django_db
def test_dry_run_prints_instead(product, sent, capsys):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=timezone.now() - timedelta(hours=2))
    call_command("send_morning_report", dry_run=True)
    assert sent == []
    out = capsys.readouterr().out
    assert out.startswith("Biceps Bar System\nSalg siste døgn\n")
    assert "Kjøp: 1\n" in out
    assert "Betalt med:\nSaldo: 35\u00a0kr, 1 kjøp\nKontant: 0\u00a0kr, 0 kjøp\nVipps: 0\u00a0kr, 0 kjøp\n" in out
    assert re.search(r"Første og siste kjøp: (\d\d:\d\d) og \1\n", out)
    assert "**" not in out


@pytest.mark.django_db
def test_command_fails_when_the_webhook_does(product, monkeypatch):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=timezone.now() - timedelta(hours=2))

    def urlopen(request, timeout):  # noqa: ARG001
        raise urllib.error.HTTPError(request.full_url, 404, "Not Found", {}, None)

    monkeypatch.setattr(report_module.urllib.request, "urlopen", urlopen)
    with pytest.raises(CommandError, match="404") as failure:
        call_command("send_morning_report")
    assert "secret" not in str(failure.value)


@pytest.mark.django_db
def test_due_report_waits_for_the_report_time(product, sent):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=MORNING - timedelta(hours=2))
    assert not send_due_report(MORNING - timedelta(minutes=1))
    assert sent == []
    assert not MorningReport.objects.exists()


@pytest.mark.django_db
def test_due_report_is_sent_once_a_day(product, sent):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=MORNING - timedelta(hours=2))
    # Late, as when the site was down at 8: still of the 24 hours up to 8, not up to now
    _order(product, 4, at=MORNING + timedelta(hours=1))

    assert send_due_report(MORNING + timedelta(hours=2))
    assert not send_due_report(MORNING + timedelta(hours=2, minutes=1))

    [(_, body, _)] = sent
    [embed] = body["embeds"]
    assert embed["footer"]["text"].endswith("til 18. desember kl. 08:00")
    assert {"name": "Kjøp", "value": "1", "inline": True} in embed["fields"]
    # Kontant and Vipps even when nothing was paid that way, and no Bonger
    assert {
        "name": "Betalt med",
        "value": "**Saldo:** 35\u00a0kr, 1 kjøp\n**Kontant:** 0\u00a0kr, 0 kjøp\n**Vipps:** 0\u00a0kr, 0 kjøp",
        "inline": False,
    } in embed["fields"]


@pytest.mark.django_db
def test_due_report_follows_the_report_time(product, sent):
    BarSettings(report_webhook=WEBHOOK, report_time=time(10, 30)).save()
    _order(product, 1, at=MORNING)
    assert not send_due_report(MORNING + timedelta(hours=2))
    assert send_due_report(MORNING + timedelta(hours=2, minutes=30))
    assert sent[0][1]["embeds"][0]["footer"]["text"].endswith("til 18. desember kl. 10:30")


@pytest.mark.django_db
def test_due_report_without_sales_sends_nothing_but_counts(product, sent):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=MORNING - timedelta(hours=25))
    assert send_due_report(MORNING)
    assert sent == []
    assert MorningReport.objects.get().day == MORNING.date()


@pytest.mark.django_db
def test_due_report_needs_a_webhook(product, sent):
    _order(product, 1, at=MORNING - timedelta(hours=2))
    assert not send_due_report(MORNING)
    assert sent == []
    assert not MorningReport.objects.exists()


@pytest.mark.django_db
def test_due_report_is_not_tried_again_after_a_failure(product, monkeypatch):
    BarSettings(report_webhook=WEBHOOK).save()
    _order(product, 1, at=MORNING - timedelta(hours=2))
    tries = []

    def urlopen(request, timeout):  # noqa: ARG001
        tries.append(request)
        raise urllib.error.URLError("down")

    monkeypatch.setattr(report_module.urllib.request, "urlopen", urlopen)
    with pytest.raises(urllib.error.URLError):
        send_due_report(MORNING)
    assert not send_due_report(MORNING + timedelta(minutes=1))
    assert len(tries) == 1


def test_scheduler_starts_once_per_process(monkeypatch):
    started = []
    monkeypatch.setattr(report_module, "_started", threading.Lock())
    monkeypatch.setattr(
        report_module.threading, "Thread", lambda **kwargs: type("T", (), {"start": lambda _: started.append(kwargs)})()
    )
    report_module.start_scheduler()
    report_module.start_scheduler()
    assert len(started) == 1
    assert started[0]["daemon"]
