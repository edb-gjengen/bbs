# /// script
# requires-python = ">=3.12"
# dependencies = ["pyscard>=2.2", "websockets>=14"]
# ///
"""
Send the UID of every card held to a PC/SC reader to BBS in the browser.

Browsers can't talk to PC/SC smart card readers (ACR122U, ACR1252U, Identiv and most
other USB NFC readers that don't act as a keyboard). This runs next to the browser on
the bar's machine and passes each card's UID on over a WebSocket. In BBS, set the card
reader to "Lokal bro (WebSocket)" under Skanneroppsett.

    uv run tools/nfc-bridge.py [--port 8765] [--url SITE]

Only BBS may listen: the sites saved by bin/setup-readers, or else bbs.neuf.no, and the
local dev server. Name another site with --url (repeatable), such as stry-bbs.neuf.no.
Browsers let any page connect to this machine, but say which site the page is from.

Needs pcscd running (Debian/Ubuntu: apt install pcscd; Arch: pacman -S pcsclite ccid,
then systemctl enable --now pcscd.socket). On Linux the kernel's NFC driver can claim
ACR122U-type readers first; if the reader isn't found, blacklist pn533_usb.
"""

import argparse
import asyncio
import logging
from pathlib import Path
from urllib.parse import urlsplit

from smartcard.CardMonitoring import CardMonitor, CardObserver
from smartcard.Exceptions import CardConnectionException, NoCardException
from websockets.asyncio.server import ServerConnection, broadcast, serve

# PC/SC "Get Data" pseudo-APDU for the card's UID, handled by the reader itself, so it
# works for every contactless card type the reader supports: MIFARE Classic, Ultralight,
# NTAG, DESFire, ISO 14443-4 cards and, on readers that do it, FeliCa and 125 kHz cards.
GET_UID = [0xFF, 0xCA, 0x00, 0x00, 0x00]
SUCCESS = (0x90, 0x00)

# Written by bin/setup-readers, one site per line
SITES_FILE = Path("/etc/bbs/sites")
DEFAULT_SITE = "https://bbs.neuf.no"
DEV_SITES = ["http://localhost:5173", "http://127.0.0.1:5173"]

log = logging.getLogger("nfc-bridge")


def site_origin(site: str) -> str:
    """The site as browsers name it: scheme://host[:port]. A bare host name means https."""
    parts = urlsplit(site if "://" in site else f"https://{site}")
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        raise argparse.ArgumentTypeError(f"not a site: {site}")
    return f"{parts.scheme}://{parts.netloc.lower()}"


def saved_sites() -> list[str]:
    try:
        lines = [line.strip() for line in SITES_FILE.read_text().splitlines()]
    except OSError:
        return []
    return [site_origin(line) for line in lines if line and not line.startswith("#")]


def read_uid(card) -> str | None:
    connection = card.createConnection()
    try:
        connection.connect()
        data, sw1, sw2 = connection.transmit(GET_UID)
    except (CardConnectionException, NoCardException) as error:
        log.warning("Could not read card: %s", error)
        return None
    finally:
        connection.disconnect()
    if (sw1, sw2) != SUCCESS:
        log.warning("Reader refused to give the UID: %02X %02X", sw1, sw2)
        return None
    return bytes(data).hex().upper()


class UidForwarder(CardObserver):
    """Called from pyscard's monitoring thread; hands UIDs to the asyncio loop."""

    def __init__(self, loop: asyncio.AbstractEventLoop, clients: set[ServerConnection]):
        self.loop = loop
        self.clients = clients

    def update(self, _observable, actions):
        added, _removed = actions
        for card in added:
            uid = read_uid(card)
            if uid:
                log.info("Card %s, sending to %d page(s)", uid, len(self.clients))
                self.loop.call_soon_threadsafe(broadcast, self.clients, uid)


async def main(host: str, port: int, sites: list[str]):
    clients: set[ServerConnection] = set()

    async def handler(connection: ServerConnection):
        clients.add(connection)
        log.info("BBS connected (%d page(s))", len(clients))
        try:
            await connection.wait_closed()
        finally:
            clients.discard(connection)

    monitor = CardMonitor()
    forwarder = UidForwarder(asyncio.get_running_loop(), clients)
    monitor.addObserver(forwarder)
    try:
        async with serve(handler, host, port, origins=sites) as server:
            log.info("Open to %s", ", ".join(sites))
            log.info("Waiting for cards; BBS can connect to ws://%s:%d", host, port)
            await server.serve_forever()
    finally:
        monitor.deleteObserver(forwarder)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    # Only this machine: anyone who can connect sees every card that is scanned
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--url", type=site_origin, action="append", help="a BBS site that may listen, repeatable")
    args = parser.parse_args()
    bbs_sites = args.url or saved_sites() or [DEFAULT_SITE]
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    asyncio.run(main(args.host, args.port, [*bbs_sites, *DEV_SITES]))
