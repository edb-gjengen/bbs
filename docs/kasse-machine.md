# Setting up the kasse machine

The plan for the operating system on the till (a Posiflex with a 1024×768 touchscreen and
an 800×400 customer display), written in December 2026 before it was installed. The
configuration below is a starting point that hasn't been tried on the machine yet, so
check it there and fix this page when something turns out differently.

The machine is set up by hand, not from edb-infra: it only runs a browser, and everything
it needs is on this page.

## The choice

| Part | Choice |
|---|---|
| OS | Ubuntu 26.04 LTS, minimal server install (no desktop) |
| Desktop | sway |
| Browser | Google Chrome, from Google's own package repository |
| Login | greetd, auto-login to a local `kasse` user without admin rights |
| Start-up | `bin/kasse --fullscreen` from sway's config |
| Updates | automatic, by unattended-upgrades, Chrome included |

### Why

- **Ubuntu**: the same as the rest of neuf's machines, so more people know their way
  around it, and the DisplayLink driver (see "Check first") supports it.
- **Google Chrome, not Chromium**: on Ubuntu, Chromium is only a snap, and snap's
  sandbox blocks the serial and USB access the scanner and card reader need. Chrome's own
  package has no such problem, and the scripts know it: `bin/setup-readers` installs
  Chrome's policies and `bin/kasse` finds `google-chrome-stable`. (On Debian 13, plain
  Chromium would do, but Debian is in no other way a better fit.)
- **sway**: the three things a two-screen kiosk needs are a few lines of its config:
  touch input only on the kasse screen, each window pinned fullscreen to its own screen,
  and no sleep, no blanking, no pointer. It is also light, which suits POS hardware.
  GNOME or KDE would work but are heavier and harder to lock down. Single-window kiosk
  programs such as cage can't drive the customer display.
- **Local user, no network logins**: a till must keep working when the network, LDAP or
  the file server is down, so nothing at login depends on them.

## Check first

- **How the customer display is connected.** Many POS customer displays are USB displays
  with a DisplayLink chip. Those need DisplayLink's own driver (from
  synaptics.com/products/displaylink-graphics), which supports Ubuntu. `lsusb | grep 17e9`
  shows whether it is one (17e9 is DisplayLink's USB vendor ID). An HDMI or VGA screen
  needs nothing extra.
- **Network access to BBS.** The site on amiga lets in only certain addresses, or a login
  from its password file (`edb-infra/roles/bbs.md`). The till has to be on an allowed
  network, or have that login saved in the browser.
- **The Posiflex model** (on the label): processor, memory, its built-in serial ports and
  how its customer display connects.

## Setup

1. Install Ubuntu 26.04 LTS Server and choose the minimal installation. Set up an admin
   account for maintenance, separate from the `kasse` user.

2. Install the desktop pieces, and Chrome from Google's .deb, which also adds Google's
   repository so Chrome gets updates:

   ```sh
   sudo apt install sway greetd fonts-noto-core fonts-noto-color-emoji git
   wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
   sudo apt install ./google-chrome-stable_current_amd64.deb
   ```

3. Create the user and get the scripts. Only `bin/kasse` and `bin/setup-readers` are
   used, from a checkout the `kasse` user can't change:

   ```sh
   sudo adduser --disabled-password --gecos "" kasse
   sudo git clone https://git.neuf.no/edb/bbs.git /opt/bbs
   sudo /opt/bbs/bin/setup-readers --url bbs.neuf.no --no-dev kasse
   ```

   Use the site the bar belongs to, such as `stry-bbs.neuf.no`. The last argument is the
   user who gets access to the readers; without it, setup-readers would pick the admin
   account running sudo. `--dry-run` shows what it will do.

4. Log in automatically, in `/etc/greetd/config.toml`:

   ```toml
   [terminal]
   vt = 1

   [default_session]
   command = "agreety --cmd sway"

   [initial_session]
   command = "sway"
   user = "kasse"
   ```

   Then `sudo systemctl enable greetd`.

5. Configure sway, in `/home/kasse/.config/sway/config`. Find the screen names with
   `swaymsg -t get_outputs` and the touchscreen with `swaymsg -t get_inputs`, and put
   them in place of `HDMI-A-1` and `DVI-I-1`:

   ```
   set $kasse HDMI-A-1
   set $display DVI-I-1

   output $kasse resolution 1024x768 position 0 0
   output $display resolution 800x400 position 1024 0
   output * bg #000000 solid_color

   # Touch only on the kasse screen; without this it is spread across both
   input type:touch map_to_output $kasse

   # Each window fullscreen on its own screen, by the page titles
   for_window [title="^BBS kasse"] move container to output $kasse, focus, fullscreen enable
   for_window [title="^BBS kundeskjerm"] move container to output $display, fullscreen enable

   default_border none
   seat * hide_cursor 1000

   # No swayidle: the screens never blank or lock
   exec /opt/bbs/bin/kasse --fullscreen
   ```

   No key bindings are set, so nothing on a keyboard closes the windows or starts a
   terminal. To maintain the machine, use another virtual console (Ctrl+Alt+F2) or ssh
   with the admin account.

6. Turn on automatic updates, Chrome included. `unattended-upgrades` is installed and on
   by default; add Google's repository to what it may update, in
   `/etc/apt/apt.conf.d/51unattended-upgrades-chrome`:

   ```
   Unattended-Upgrade::Origins-Pattern { "origin=Google LLC"; };
   ```

   Check with `sudo unattended-upgrade --dry-run --debug`.

7. Reboot. Both windows should open on their screens, and a scan should reach the
   kasse. In BBS, check Skanneroppsett on the till once to see that the readers are
   found.

## Afterwards

- Updating the scripts: `sudo git -C /opt/bbs pull`. The pages themselves update with
  every deploy of the site.
- If the browser profile ever gets into a bad state, delete
  `/home/kasse/.local/share/bbs-kasse` and log in again; the readers' permissions come
  from the policies setup-readers installed, not from the profile.
