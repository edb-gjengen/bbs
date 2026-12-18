# Getting started

Before starting, make sure you have [mise](https://mise.jdx.dev) installed. It manages Python, Node, uv and prek.

```bash
mise install
prek install
uv run manage.py migrate
cp .env-default .env
uv run manage.py seed_demo_data

# Optional: create an admin login
uv run manage.py createsuperuser
```

Start the backend and frontend in separate terminals from the project root:

```bash
mise run server
```

```bash
mise run frontend-run
```

Vite prints the frontend URL when it starts (normally <http://localhost:5173/>; if that port is busy, it selects another). Django runs at <http://localhost:3000/>; open the admin directly at <http://localhost:3000/admin/> or through the frontend dev proxy at the printed Vite URL followed by `/admin/`. The GraphQL API is at <http://localhost:3000/graphql/>; the frontend uses Vite's proxy for development API requests.

To test the frontend against a different backend, set `VITE_DEV_API_PROXY` when starting Vite, for example `VITE_DEV_API_PROXY=https://bbs.neuf.no mise run frontend-run`. This affects the development proxy only; use caution with a live backend, since app changes and submissions may modify production data.

The demo products are what the bar had for sale in December 2026. The demo data includes a barcode on every demo product (EAN-13 codes in the 200 range, which real products never use), a card for every demo person (UIDs `DE300001` and up), and a photo for the beers without one (public domain and CC0 photos in `bbs/demo_photos/`, credited in its `CREDITS.md`), so the register, the kasse and `/pos/simulator` can be tried with scans. Barcodes, cards and photos set by hand are left alone.

For more realistic statistics, `uv run manage.py seed_demo_data --size medium` also generates random users, orders and deposits spread over time (`small`, `medium` or `large`; add `--seed N` for reproducible output). It adds more data on every run.

To create the admin during data seeding instead, set `BBS_SEED_ADMIN_PASSWORD` for that command; the command only creates a local `admin` superuser if one does not already exist.

## Language

The app is in Norwegian, and the Django admin in English (`bbs/middleware.py`). Give models and fields an English `verbose_name` where the name in the code isn't clear enough, and write help texts and choices in English too. Messages the API returns are shown in the app, so they are in Norwegian.

## Correcting mistakes

Orders, deposits and inventory transactions are corrected in the Django admin, which keeps balances and stock right by itself:

- **Deleting** one undoes it. An order paid from a balance gives the money back, and its goods go back in stock. A deleted deposit is taken off the balance, and a deleted inventory transaction out of the stock. Don't correct the balance or stock by hand as well.
- **Adding** a deposit or an inventory transaction there counts on the balance or in the stock, as in the app. Orders are only made in the app.
- Orders and deposits can't be changed, so delete the wrong one and make it again. An inventory transaction's price and comment can be changed, but not its product or quantity.
- People and products with a history can't be deleted, since the reports need it. Take a product out of sale by turning off **For sale**.

## Always in stock

What is poured, like shots, can't be counted: one bottle gives a different number of shots each time, and a shot isn't sold as the bottle it came from. Tick **Always in stock** on such a product, on the **Ny vare** page or in the Django admin (Products). Then:

- It is for sale and on the menu until **For sale** is turned off by hand. Selling it never makes it sold out, and ticking the box puts a product that was sold out on paper for sale again.
- Sales and purchases don't change its stock, and the kasse and Kjøp drikke never warn that there isn't enough of it.
- Purchases of it can still be registered, so that what was spent is in the report. Varebeholdning shows its stock as "Alltid", and leaves it out of the totals; the morning report never lists it as empty.

## Testing

```bash
mise run test
```

## Logins

BBS has no login of its own: nginx in front of it decides who gets in (the bar's machines by address, anyone else with its basic auth). So everything in the app, cards, barcodes, new products and registering purchases included, works for whoever reaches it. Only the Django admin has a login, with Django users (`createsuperuser`). The one page open to everyone is [Sjekk saldo](#sjekk-saldo-public).

## Names

Nobody can be added with the same name as someone who is already there, in any of the places people are added, since the lists show people by name alone. The Django admin refuses it too, when renaming someone or giving someone a balance. Upper and lower case and extra spaces don't count, so "kari  NORDMANN" is the same as "Kari Nordmann". Add something that tells them apart, like a middle name or an initial. The server refuses it (`NAME_TAKEN`), and the forms say so as the name is typed. Logins for the Django admin without a balance don't count.

## Barcode and card readers

BBS works with a barcode reader and an NFC/RFID card reader, and fully without them. In the register, a scanned barcode adds the product to the order and a scanned card selects the person buying. "Ekstern" and clicking a name still work as before. On the deposit page a card selects the person.

- **New products** are made on the **Ny vare** page (`/inventory/new`, from Varebeholdning). They go on sale once some are registered as bought, or at once if they are [always in stock](#always-in-stock). Everything about them can be changed in the Django admin.
- **Products** get their barcode on the **Strekkoder** page (`/barcodes`). Scan the product, then link it to a product or create a new one with the barcode filled in. The barcode can also be typed into the Django admin (Products → Barcode); scanning into that field only works with a reader in keyboard mode.
- **Cards** are linked to people on the **Kort** page (`/cards`). Scan the card, pick the person, save. A new person can get their card right away, in the form for creating them. A person can have several cards. Cards can also be managed in the Django admin.
- **Which readers are connected, and how**, is set per machine on **Skanneroppsett** (`/scanners`, in the Admin menu). It's stored in the browser's localStorage. That page also shows each scan as it arrives, for testing.
- **A keyboard on the screen**, for a touchscreen without one, is turned on per machine on the same page. It comes up when a field is tapped, on every page but the kasse and the Django admin, with a number pad for prices and amounts.

Each reader uses one of these drivers (`frontend/src/scanner/drivers/`):

| Driver | For | Notes |
| --- | --- | --- |
| USB-tastatur (default) | Readers that type the code and press Enter: the Intermec SG20T's factory USB keyboard mode, most generic USB NFC readers | No setup. Fast bursts of keystrokes count as scans; normal typing doesn't. |
| USB-seriell | Readers in serial mode (SG20T in USB-COM mode), one code per line | Chrome/Edge only (Web Serial). Pick the device once on Skanneroppsett. |
| Lokal bro (WebSocket) | PC/SC readers such as ACR122U, which browsers can't reach | Run `uv run tools/nfc-bridge.py` on the same machine; see the script for setup. Only the BBS sites saved by `bin/setup-readers` (or given with `--url`) may connect to it. |
| wCopy NFC-leser (WebHID) | NSCCN "wCopy Smart Reader" (USB `0416:b030`), which needs its own protocol | Chrome/Edge only. Pick the reader once on Skanneroppsett. BBS asks it for a card a few times a second. |
| Av | No reader | |

To put the Intermec SG20T in serial mode, scan the "USB Virtual COM" barcode in its user guide (chapter 3, USB Interface → USB Cable Mode). The scanner beeps and restarts. Run `sudo bin/setup-readers` so the browser can open it, then choose USB-seriell on Skanneroppsett and click "Velg enhet". To go back to keyboard mode, scan "USB Keyboard HID" on the same page of the guide.

The wCopy reader isn't a keyboard and has no documented protocol. It was worked out from its Windows software (see `frontend/src/scanner/drivers/wcopyProtocol.ts`).

On Linux, readers in serial mode and the wCopy reader are device files only root can open. Run `sudo bin/setup-readers --url SITE` once on each bar machine, then restart the browser. SITE is the deployment the machine uses, such as `bbs.neuf.no` or `bbs.stry.no` (a host name means https; repeat `--url` for several). The script gives the desktop user access to the readers, and installs browser policies (Chromium, Chrome, Brave, Edge) that let those sites use them without asking, so nobody has to pick the readers again after a restart. It saves the sites in `/etc/bbs/sites`, so later runs (and `bin/kasse`) need no `--url`. The local dev server is included unless `--no-dev`; `--dry-run` shows what it does, and `--uninstall` undoes it. To add a serial scanner from another brand, add its USB vendor ID to the list at the top of the script.

Posiflex terminals and scanners work like any other: in HID mode they type like a keyboard, and in VCOM (serial) mode they use the USB-seriell driver. The script knows Posiflex's vendor IDs. A built-in COM port (not USB) shows up in the port picker as "Innebygd serieport"; the serial group the script adds the user to covers it.

When both readers type like a keyboard, BBS can't tell which one scanned. It checks product barcodes first and cards second, which is enough in practice. To tell them apart anyway, program a prefix into one of the readers and enter it on Skanneroppsett.

Card IDs are stored the way the reader reports them, without separators and in upper case. Any card type the reader can read works: MIFARE Classic, Ultralight, NTAG, DESFire, student cards, 125 kHz EM cards. Bank cards and phone wallets send a new random ID every time, so they can't be used. If you replace the card reader with one that formats IDs differently (decimal instead of hex, or reversed bytes), set it up to match or register the cards again.

To support a new kind of reader, add a driver implementing `Driver` in `frontend/src/scanner/types.ts`, give it a config in `scanner/config.ts`, and list it in `scanner/drivers/index.ts` and `ScannerProvider.tsx`. The pages only use `useScan` and don't depend on the hardware.

## Kasse (POS mode)

`/pos` is a full-screen till for a touchscreen (designed for 1024×768), with a customer display at `/customer-display` (designed for 800×400) on a second monitor. Both are in the Admin menu as Kassemodus.

- **Salg**: scan the customer's card, or tap Ekstern, or "Velg person" for someone without their card (a list narrowed by first letter, no keyboard needed). "Ny person" in that list adds someone by name alone, with an on-screen keyboard; a card scanned there becomes theirs. Nobody can be added with a name someone already has (see Names below). Their email, which their picture comes from, can be added later in the Django admin. Then scan or tap products, shown with their photo, or their initials on a colour of their own if they have none (photos are uploaded in the Django admin). The receipt on the right has − and + per line. It warns when there is more in the order than in stock, as does Kjøp drikke, but sells it all the same. If the buyer's balance is too low, Kjøp offers "Sett inn penger", which switches to Innskudd with that person and a round amount, and comes back to the same order afterwards.
- **Paying**: a person pays from their balance with Kjøp, or on the spot in cash or by Vipps; Ekstern pays in cash or by Vipps. External prices are the standard, for Ekstern and people alike; only admins (those with "Staff status" or "Superuser status" in the Django admin) buy at internal prices, and the kasse then says "Interne priser" under their name. For cash, tap what the customer handed over to see the change. Vipps is confirmed by hand: tap whose Vipps the customer paid to, then Mottatt once the payment has come. The customer display shows that person's name, so the customer knows whom to pay. The low-balance prompt offers cash and Vipps too. The Vipps button shows Vipps's logo once the official file is put in `frontend/src/assets/payment/` (see the README there); none is included.
- **Bonger**: "Bong" on a receipt line pays for one of its units with a bong, up to the bong's value (50 kr to begin with; change it in the Django admin under Settings, where a bong is called a voucher, and an open kasse picks it up within a minute); the rest is paid as usual, and no change is given. Bonger aren't tracked, only counted.
- **Innskudd**: scan a card or use "Velg person", then tap an amount (50, 100, 200, 500) or type it on the number pad. Every deposit needs a confirmation, which asks whether it was paid in cash or by Vipps, and for Vipps whose Vipps got it (the deposit page asks the same), and the customer display shows the amount as it's entered, so the customer can check it. Amounts that would take the balance over the maximum are refused: 5000 kr to begin with, changed in the Django admin under Settings (maximum balance).
- **Vipps recipients**: whose Vipps the bar's Vipps payments can go to. Tick **Vipps recipient** on the person under User profiles in the Django admin; the kasse picks up the change within a minute. Vipps, for a purchase (after bonger) or a deposit, has to be at least the **Vipps minimum**, 200 kr to begin with, under Settings in the Django admin; less is paid in cash. Nothing is chosen in advance, so each Vipps payment and deposit needs a tap on the person. The log shows whose Vipps each one went to, and the report adds up what went to each of them, sales and deposits. Deposits from before this was recorded show no method.
- **The customer display** greets the buyer and shows their balance, the order and the total as it's built, the deposit amount, and a thank-you with the new balance. It follows the kasse through the browser (BroadcastChannel), so both windows must run in the same browser profile on the same computer. It doesn't run the readers; the kasse does.

On the till, run `bin/kasse` (after `sudo bin/setup-readers --url SITE`). It opens both as browser windows without address bars, placed for a 1024×768 monitor with the customer monitor to its right; `--kasse X,Y` and `--display X,Y` move them, `--fullscreen` fills each monitor, and `--url` opens another deployment. A login saved in `/etc/bbs/login` gets it past nginx without a keyboard (see the script). Tiling desktops place windows themselves, so add window rules there for the titles "BBS kasse" and "BBS kundeskjerm". [docs/kasse-machine.md](docs/kasse-machine.md) is the plan for setting up the till itself: Ubuntu, sway and Chrome. The kasse has no button for the display, so that nobody opens a second one by accident: if its window is closed, quit the browser and run `bin/kasse` again.

To see and try it without the till, open **`/pos/simulator`** on any computer: both screens side by side at their real sizes (scaled down on smaller screens), working together like on the till. Below them you can type a code and send it to the kasse as a test scan, as a barcode or as a card (the demo cards are `DE300001` and up), and connected readers work too while the kasse has focus. Each touch or click on the kasse shows as a fading ring, for screen recordings (turn it off with "Vis berøringer"); for touch without a touchscreen, turn on device emulation in the browser's developer tools.

## When no answer comes

If the connection drops right after a purchase or deposit has been registered, the page can't know that it was. So each one is sent with an ID of its own (`requestId`), the same on every try, and the server registers it only once. If the order or the amount was changed before the second try, nothing more is registered: the message says what went through the first time, and the form is cleared so that only the rest is added.

## Registering purchases

**Registrer varetransaksjon** (on the Varebeholdning page) takes prices the way the receipt has them. For beer bought in six-packs, choose 6-pk, then enter the number of packs and the price of one pack; BBS works out the number of units and the price of each, and shows the total to compare with the receipt. Any other pack size can be typed, and Enkeltvis is for single units. Since the app has no login, whoever registers it chooses themselves (**Registrert av**), which is required. **Kjøpt av** is the same person unless someone else is chosen, and the date can be set back when the receipt is from another day. Who registered it and when are kept.

When a product is chosen, the form shows what it cost last time, per unit and per pack, and starts with the same pack size. It says how much the new price differs, and warns when it's more than 25 % off, which usually means a pack's price was entered as a unit's. The warning doesn't stop you from registering it.

## Menu screen

`/menu` (Menyskjerm in the Admin menu) is a menu for people to look at, on a screen on the wall, in landscape or portrait. It lists the products that are for sale (active), cheapest first, with the country's flag, an icon for what it's served in, volume, alcohol and the external price. It picks the number of columns and the text size so that everything fits, since nobody can scroll it. Under Settings in the Django admin you can hide the title, the flags and the icons, which leaves room for larger text, write prices as 50,- instead of 50, and group the products under headings. Each product's **Group on the menu** is chosen when it's made or in the Django admin; those without one come last, under Annet.

It needs no kasse, readers or login in BBS, so it can run on any computer that reaches the site. It looks for changes every minute: a product that sells out in the kasse disappears, and one that's restocked comes back. Every 10 minutes it also reloads the whole page, so that a screen left on gets a new version of BBS after a deploy; it waits while the server doesn't answer, so if the network goes down, the last menu stays up. A reload leaves fullscreen made by clicking the page, so for a screen left on, use `--kiosk` below.

To show it without anything around it: `google-chrome-stable --kiosk https://bbs.neuf.no/menu`, or open the page and click it for fullscreen. Turn off sleep and screen blanking on that computer. On Linux the flags need a colour emoji font (`fonts-noto-color-emoji`); on Windows, Chrome shows the country codes instead.

The icon comes from the product's **Type** (Can, Bottle, Glass, Wine glass, Shot, Snacks or Snus), chosen when it's made or in the Django admin. Type and volume can be filled in for many products at a time, right in the product list. Products without them show on the menu too, just without the icon or the volume.

## Sjekk saldo (public)

`/saldo` lets anyone look up their balance by name, without a login, also from outside the bar. It's a plain page rendered by Django (`bbs/views/balance.py`, `bbs/templates/bbs/saldo.html`), with no JavaScript, no files of its own and no GraphQL, so that it is the one path nginx needs to let through.

- It lists nobody until a name is searched for.
- The search needs at least 3 characters. Every word must be part of the first or last name, so "ada love" finds Ada Lovelace.
- More than 10 matches shows none, and asks for more of the name, so nobody can list everyone with short searches.
- Only people with a balance are shown (not admin logins), and not those who are inactive. It shows the name and the balance, nothing else.

Everything else stays behind nginx's addresses and login. To open this page, the tenant's vhost in [edb-infra](https://git.neuf.no/edb/edb-infra) needs a location of its own for the exact path, through `extra` in `proxy_vhost` (`lib/nginx.py`), set from the tenant in `group_data/bbs.py`. Use the tenant's `http_port`:

```nginx
location = /saldo {
    auth_basic off;
    allow all;
    proxy_pass http://127.0.0.1:PORT;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
}
```

The search form always goes to `/saldo` exactly; `/saldo/` works too, but stays behind the login.

## Morning report

With a webhook under *Morning report* in the settings in the admin, bbs posts a short report there every morning, in Norwegian, of the 24 hours up to the report time (08:00 unless changed there): purchases, items and money by payment method, the first and last sale, the five best sellers, deposits and what sold out. It is a Discord embed, so the link is a Discord channel's webhook (Server Settings, Integrations, Webhooks). Its image, the header's BBS (`bbs/assets/bbs.png`, drawn by `tools/render-logo.py`), is uploaded with the message rather than linked, since Discord can't reach a site behind a login or an address filter. After 24 hours without sales nothing is sent.

No cron job or timer is needed. Every process that serves `bbs/wsgi.py`, such as each gunicorn worker, checks once a minute whether the report is due, and the first to record the day in `MorningReport` sends it, so it goes out once however many processes or machines share the database. If the site was down at the report time, the report goes out when it is back, still of the 24 hours up to that time. A failed send is logged, which reaches Sentry, and isn't tried again that day. `manage.py runserver` loads it too (`WSGI_APPLICATION`), so a webhook in a development database gets reports as well.

`uv run manage.py send_morning_report` sends the report of the 24 hours up to now right away, to try the webhook; `--dry-run` prints it instead. The link is all anyone needs to post in the channel, so the API never shows it, and errors leave it out.

## Deployment

Every push to main, or to another branch listed in `.gitea/workflows/deploy.yml`, that passes the tests is built into `git.neuf.no/edb/bbs:<sha>` and deployed to amiga, while the repository variable `DEPLOY_AMIGA` is `true`. The image runs with `bbs.settings_prod`: SQLite and uploads in `/data`, Django under `/api/` and the frontend at the root. The stacks on amiga, one per tenant, are the `bbs` role in [edb-infra](https://git.neuf.no/edb/edb-infra), which also says which branch each tenant runs: bbs.neuf.no runs main, and bbs.stry.no runs `feature/barcode-and-card-readers` until that is merged.

## References

- We use JS code generation to work with queries/mutations in our graphql API: <https://github.com/dotansimha/graphql-typed-document-node>

## TODO-old

- Larger pictures
- Compact GUI for max 768 vertical pixels
  - Search right of in title
