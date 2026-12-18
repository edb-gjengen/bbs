"""The morning report: what was sold in the last 24 hours, posted to a webhook such as a Discord channel's."""

import json
import logging
import re
import threading
import time
import urllib.parse
import urllib.request
import uuid
from collections import Counter
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

from django.db import IntegrityError, close_old_connections, transaction
from django.db.models import Count, Sum
from django.utils import timezone

from bbs.models import BarSettings, MorningReport, Order, OrderLine, PaymentMethod, Product, Transaction

logger = logging.getLogger(__name__)

# Discord refuses a field longer than this
FIELD_LENGTH = 1024
# --interlace in the frontend's global.css, the colour of "Biceps Bar System" under the header's BBS
COLOR = 0x7998EE
AUTHOR = "Biceps Bar System"
# The header's BBS, from tools/render-logo.py
LOGO = Path(__file__).parent / "assets" / "bbs.png"
MONTHS = [
    "januar",
    "februar",
    "mars",
    "april",
    "mai",
    "juni",
    "juli",
    "august",
    "september",
    "oktober",
    "november",
    "desember",
]
TOP_PRODUCTS = 5
NBSP = "\u00a0"
# As the kasse calls them; the labels in PaymentMethod are the admin's English
PAYMENT_NAMES = {
    PaymentMethod.SALDO: "Saldo",
    PaymentMethod.KONTANT: "Kontant",
    PaymentMethod.VIPPS: "Vipps",
}
_MARKDOWN = re.compile(r"([\\*_~`|>#\[\]-])")


def kr(amount: Decimal | int) -> str:
    """Norwegian style: 1 500 kr, and 24,95 kr when there are øre."""
    amount = Decimal(amount)
    text = f"{amount:,.0f}" if amount == amount.to_integral_value() else f"{amount:,.2f}"
    return text.replace(",", NBSP).replace(".", ",") + f"{NBSP}kr"


def _plain(text: str) -> str:
    """A name as it is written, not read as Discord's markdown."""
    return _MARKDOWN.sub(r"\\\1", text)


def _clock(moment: datetime) -> str:
    """A time of day as a Discord timestamp, which shows it in each reader's own time zone and format."""
    return f"<t:{int(moment.timestamp())}:t>"


_TIMESTAMP = re.compile(r"<t:(\d+):t>")


def _local_clock(match: re.Match) -> str:
    return f"{timezone.localtime(datetime.fromtimestamp(int(match[1]), tz=UTC)):%H:%M}"


def _when(moment: datetime) -> str:
    """18. desember kl. 08:00, in local time."""
    local = timezone.localtime(moment)
    return f"{local.day}. {MONTHS[local.month - 1]} kl. {local:%H:%M}"


def _field(name: str, value: str, *, inline: bool = True) -> dict:
    """A field: inline ones share a row, up to three, and the others have a row of their own."""
    if len(value) > FIELD_LENGTH:
        value = value[: FIELD_LENGTH - 1] + "…"
    return {"name": name, "value": value, "inline": inline}


@dataclass
class Report:
    """A Discord embed, and the files it shows, by the name it gives them."""

    embed: dict
    files: dict[str, bytes] = field(default_factory=dict)

    def attach(self, name: str, content: bytes) -> str:
        self.files[name] = content
        return f"attachment://{name}"


def morning_report(end: datetime | None = None) -> Report | None:
    """A report of the 24 hours up to end, now by default. None when nothing was sold."""
    end = end or timezone.now()
    start = end - timedelta(hours=24)
    orders = Order.objects.filter(created__gte=start, created__lt=end)
    created = sorted(orders.values_list("created", flat=True))
    if not created:
        return None

    by_method = orders.values_list("payment_method").annotate(total=Sum("order_sum"), count=Count("pk")).order_by()
    paid = {method: total for method, total, _ in by_method}
    counts = {method: count for method, _, count in by_method}
    # Bonger also pay parts of orders paid otherwise, so they are counted in bonger rather than in purchases
    paid[PaymentMethod.BONG] = paid.get(PaymentMethod.BONG, 0) + (orders.aggregate(total=Sum("bong_sum"))["total"] or 0)
    bonger = OrderLine.objects.filter(order__in=orders).aggregate(count=Sum("bonger"))["count"] or 0
    # The others always, so a night is easy to compare with another; bonger only when some were used
    payments = [
        f"**{name}:** {kr(paid.get(method, 0))}, {counts.get(method, 0)} kjøp"
        for method, name in PAYMENT_NAMES.items()
        if method != PaymentMethod.BONG
    ]
    if bonger:
        payments.append(f"**Bonger:** {kr(paid[PaymentMethod.BONG])}, {bonger} {'bong' if bonger == 1 else 'bonger'}")

    sold = Counter(
        dict(
            OrderLine.objects.filter(order__in=orders)
            .values_list("product_id")
            .annotate(units=Sum("amount"))
            .order_by()
        )
    )
    products = Product.objects.in_bulk(sold)
    top = sorted(sold.items(), key=lambda item: (-item[1], products[item[0]].name))[:TOP_PRODUCTS]
    sold_out = sorted(
        product.name for product in products.values() if product.inventory_amount <= 0 and not product.always_in_stock
    )
    deposits = Transaction.objects.filter(created__gte=start, created__lt=end).aggregate(
        count=Count("pk"), total=Sum("amount")
    )

    fields = [
        _field("Solgt for", kr(sum(paid.values()))),
        _field("Kjøp", str(len(created))),
        _field("Varer", str(sum(sold.values()))),
        # Lists, in rows of their own: beside others they wrap in a third of the width
        _field("Betalt med", "\n".join(payments), inline=False),
        _field("Mest solgt", "\n".join(f"**{units}** {_plain(products[pk].name)}" for pk, units in top), inline=False),
        _field("Første og siste kjøp", f"{_clock(created[0])} og {_clock(created[-1])}"),
    ]
    if deposits["count"]:
        fields.append(_field("Innskudd", f"{deposits['count']}, til sammen {kr(deposits['total'])}"))
    if sold_out:
        fields.append(_field("Tomt", ", ".join(_plain(name) for name in sold_out), inline=False))

    report = Report(
        {
            "title": "Salg siste døgn",
            "color": COLOR,
            "fields": fields,
            # Not Discord's timestamp, which is in each reader's language: "Today at 08:00"
            "footer": {"text": f"Fra {_when(start)} til {_when(end)}"},
        }
    )
    logo = report.attach("bbs.png", LOGO.read_bytes())
    report.embed["author"] = {"name": AUTHOR, "icon_url": logo}
    report.embed["thumbnail"] = {"url": logo}
    return report


def as_text(report: Report) -> str:
    """The report as plain text, for the terminal."""
    embed = report.embed
    lines = [embed["author"]["name"], embed["title"]]
    for each in embed["fields"]:
        value = each["value"]
        separator = "\n" if "\n" in value else " "
        lines.append(f"{each['name']}:{separator}{value}")
    lines.append(embed["footer"]["text"])
    # Without Discord's markdown, and its timestamps in local time
    return _TIMESTAMP.sub(_local_clock, "\n".join(lines).replace("**", ""))


def _multipart(payload: dict, files: dict[str, bytes]) -> tuple[bytes, str]:
    """Discord's form for a message with files: the JSON as payload_json, and files[n] for each file."""
    boundary = uuid.uuid4().hex
    parts = [
        (
            'Content-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json',
            json.dumps(payload).encode(),
        )
    ]
    for number, (name, content) in enumerate(files.items()):
        content_type = "image/png" if name.endswith(".png") else "application/octet-stream"
        disposition = f'Content-Disposition: form-data; name="files[{number}]"; filename="{name}"'
        parts.append((f"{disposition}\r\nContent-Type: {content_type}", content))
    body = b"".join(f"--{boundary}\r\n{headers}\r\n\r\n".encode() + content + b"\r\n" for headers, content in parts)
    return body + f"--{boundary}--\r\n".encode(), f"multipart/form-data; boundary={boundary}"


def post(url: str, report: Report, timeout: float = 15) -> None:
    """Post the report to a Discord webhook, or any that takes Discord's form. Raises on failure."""
    if urllib.parse.urlsplit(url).scheme not in {"http", "https"}:
        raise ValueError("The webhook must be an http or https link.")
    payload = {
        "embeds": [report.embed],
        "attachments": [{"id": number, "filename": name} for number, name in enumerate(report.files)],
        # Nobody is notified, even if a product is called @everyone
        "allowed_mentions": {"parse": []},
    }
    body, content_type = _multipart(payload, report.files)
    request = urllib.request.Request(  # noqa: S310 (the scheme is checked above)
        url,
        data=body,
        # Discord turns away Python's default user agent
        headers={"Content-Type": content_type, "User-Agent": "bbs-morning-report"},
    )
    with urllib.request.urlopen(request, timeout=timeout):  # noqa: S310
        pass


def send_due_report(now: datetime | None = None) -> bool:
    """
    Send today's report, of the 24 hours up to the report time, once that time has passed. True if this call saw to it.

    Every web process calls this; the one that records the day first sends it, so it is sent once wherever bbs runs.
    """
    bar_settings = BarSettings.current()
    if not bar_settings.report_webhook:
        return False
    now = timezone.localtime(now)
    end = timezone.make_aware(datetime.combine(now.date(), bar_settings.report_time))
    if now < end:
        return False
    try:
        with transaction.atomic():
            MorningReport.objects.create(day=now.date())
    except IntegrityError:
        return False
    # Not tried again if it fails: the day is taken, and a broken link would fail every minute
    if report := morning_report(end):
        post(bar_settings.report_webhook, report)
    return True


def _run_scheduler(interval: float) -> None:
    while True:
        try:
            send_due_report()
        except Exception:
            # The link is left out of the message: it is all anyone needs to post to the channel
            logger.exception("The morning report could not be sent")
        finally:
            close_old_connections()
        time.sleep(interval)


_started = threading.Lock()


def start_scheduler(interval: float = 60) -> None:
    """Check for a due report every `interval` seconds in this process, from a thread of its own. Once per process."""
    if _started.acquire(blocking=False):
        threading.Thread(target=_run_scheduler, args=(interval,), daemon=True, name="morning-report").start()
