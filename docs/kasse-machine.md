# Setting up the kasse machine

The plan for the operating system on the till (a Posiflex HS-3500 with a 1024×768
touchscreen and an 800×480 customer display), written in December 2026 before it was installed. The
configuration below is a starting point that hasn't been tried on the machine yet, so
check it there and fix this page when something turns out differently.

The machine is set up by hand, not from edb-infra: it only runs a browser, and everything
it needs is on this page.

## The choice

| Part | Choice |
|---|---|
| OS | Ubuntu 26.04 LTS Server (no desktop) |
| Desktop | sway |
| Browser | Google Chrome, from Google's own package repository |
| Login | greetd, auto-login to a local `kasse` user without admin rights |
| Start-up | `bin/kasse --fullscreen` from sway's config |
| Updates | automatic, by unattended-upgrades, Chrome included |

### Why

- **Ubuntu**: the same as the rest of neuf's machines, so more people know their way
  around it, and it already runs on this one.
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

## The machine

Read from the machine on 2026-12-17, when it ran Ubuntu Desktop 22.04.5. (It was sold with
Windows 10 IoT Enterprise 2015, which is no longer on it.)

| Part | What it is |
|---|---|
| Model | Posiflex HS-3500 series; by its screen an HS-3510W or HS-3512W |
| Processor | Intel Celeron J1900 (Bay Trail), four cores |
| Memory | 4 GB (one DDR3L SO-DIMM, 8 GB at most) |
| Disk | 64 GB SSD, starts by UEFI |
| Kasse screen | 1024×768, `eDP-1` |
| Touch | eGalaxTouch, USB `0eef:c000`, ordinary USB touch |
| Customer display | 800×480, DisplayLink LM6207, USB `17e9:0486`, `VGA-1` |
| Barcode scanner | Opticon, USB `065a`. Switched from keyboard (`a001`) to serial mode (`a002`) |
| Card reader | wCopy Smart Reader, USB `0416:b030` |
| Magnetic stripe reader | Posiflex, USB `0d3a:0500` (BBS doesn't use it) |
| Receipt printer | Posiflex HS35, USB `0d3a:0377`, `/dev/ttyACM0` (BBS doesn't use it) |
| Network | Realtek gigabit; no WiFi found |

What that means here:

- **The customer display works with sway from Ubuntu 26.04** (tested on the machine on
  2026-12-17, with 26.04's sway 1.11 in a container on 22.04's kernel: both screens came on
  at their right sizes). It's an older kind of DisplayLink that the kernel's own `udl` driver
  runs, so it needs nothing from DisplayLink. Don't use an older Ubuntu: a USB display has
  no graphics processor, and the sway versions before 1.11 have no way around that.
- **The customer display page fits.** It was designed for 800×400, but follows the window's
  size, and looks right at 800×480.
- **The readers are supported**: the scanner as "USB-seriell", the card reader as "wCopy
  NFC-leser", and `setup-readers` knows both.
- **If it freezes at random**: this processor generation was known for that on older Linux
  kernels. Try the kernel option `intel_idle.max_cstate=1`.

More in the [manual](https://www.poshw.cz/file/p27.pdf) and the
[HS3510 spec sheet](https://www.scansource.com/~/media/pos-and-barcode-us/brands/posiflex/training/pdf2/Posiflex-HS3510-Specsheet-EN).

## Before installing

1. **Network access to BBS.** bbs.neuf.no lets in only certain addresses, or a login from its
   password file (`edb-infra/roles/bbs.md`). Biceps and triceps are let in by their
   addresses on the wired workstation network (`158.36.186.0/25`). The till is on the NAT
   network (`10.10.0.0/16`), where it shares its outside address with everyone else, so it
   can't be let in that way. It logs in by itself instead, see The site's login.

2. **Copy anything worth keeping** from the disk; the installation erases it.

## Setup

1. Install Ubuntu 26.04 LTS Server. In the installer:
   - "Ubuntu Server", not "minimized", which leaves out everyday tools such as editors
   - no third-party drivers: the kernel has what this machine needs
   - the whole disk, without LVM and without encryption (which asks for a password at
     every start)
   - an admin account for maintenance, not called `kasse`; that user comes in step 3
   - OpenSSH server, and none of the snaps

2. Install the desktop pieces, and Chrome from Google's .deb, which also adds Google's
   repository so Chrome gets updates:

   ```sh
   sudo apt install sway swaybg greetd fonts-noto-core fonts-noto-color-emoji git
   wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
   sudo apt install ./google-chrome-stable_current_amd64.deb
   ```

   Check that the customer display's driver is there with `modinfo udl`. If it isn't
   found, `sudo apt install linux-modules-extra-$(uname -r)` may add it.

3. Create the user and get the scripts. Only `bin/kasse` and `bin/setup-readers` are
   used, from a checkout the `kasse` user can't change:

   ```sh
   sudo adduser --disabled-password --gecos "" kasse
   sudo git clone --branch feature/barcode-and-card-readers https://git.neuf.no/edb/bbs.git /opt/bbs
   sudo /opt/bbs/bin/setup-readers --url bbs.stry.no --no-dev kasse
   ```

   The branch is needed until it is merged: `main` has neither the scripts nor the kasse.
   For the same reason the site is bbs.stry.no, since bbs.neuf.no runs `main`. The last argument is the
   user who gets access to the readers; without it, setup-readers would pick the admin
   account running sudo. `--dry-run` shows what it will do.

4. Log in automatically, in `/etc/greetd/config.toml`:

   ```toml
   [terminal]
   vt = 7

   [default_session]
   command = "/usr/sbin/agreety --cmd sway"
   user = "_greetd"

   [initial_session]
   command = "sway"
   user = "kasse"
   ```

   Then `sudo systemctl enable greetd`.

5. Configure sway, in `/home/kasse/.config/sway/config`. The screen names are
   the ones sway gave in the test; if a screen stays black, check them with
   `swaymsg -t get_outputs`:

   ```
   set $kasse eDP-1
   set $display VGA-1

   output $kasse resolution 1024x768 position 0 0
   output $display resolution 800x480 position 1024 0
   output * bg #000000 solid_color

   # Touch only on the kasse screen; without this it is spread across both
   input type:touch map_to_output $kasse

   # Each window fullscreen on its own screen, by the address it was opened with
   workspace kasse output $kasse
   workspace kunde output $display
   assign [app_id="__pos-"] workspace kasse
   assign [app_id="__customer-display-"] workspace kunde
   for_window [app_id="__pos-"] fullscreen enable
   for_window [app_id="__customer-display-"] fullscreen enable, focus output $kasse
   # Keep the focus on the kasse: a reader in keyboard mode types into the focused window
   focus_on_window_activation none

   default_border none
   seat * hide_cursor 1000

   # No swayidle: the screens never blank or lock
   # Chrome takes its language from these
   exec env LANG=nb_NO.UTF-8 LANGUAGE=nb /opt/bbs/bin/kasse --fullscreen
   ```

   The language has to exist first: `sudo locale-gen nb_NO.UTF-8`. To keep Chrome from
   offering to translate the pages, put this in
   `/etc/opt/chrome/policies/managed/kasse.json`:

   ```json
   {
     "TranslateEnabled": false,
     "DefaultBrowserSettingEnabled": false
   }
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

7. Make it start on its own after being switched off. Nobody is at a keyboard to answer
   questions at start-up, so let the disk check repair what it finds instead of stopping,
   and make the power button shut down quickly, so nobody holds it down to cut the power:

   ```sh
   sudo sed -i 's/^GRUB_CMDLINE_LINUX_DEFAULT="/&fsck.repair=yes /' /etc/default/grub
   sudo update-grub
   sudo mkdir -p /etc/systemd/logind.conf.d /etc/systemd/system.conf.d
   printf '[Login]\nHandlePowerKey=poweroff\nPowerKeyIgnoreInhibited=yes\n' | sudo tee /etc/systemd/logind.conf.d/kasse.conf
   printf '[Manager]\nDefaultTimeoutStopSec=10s\n' | sudo tee /etc/systemd/system.conf.d/kasse.conf
   ```

   Check after the next start with `cat /proc/cmdline`, which should include
   `fsck.repair=yes`. See Switching it off and on below for why.

8. Reboot. Both windows should open on their screens, and a scan should reach the
   kasse. In BBS, check Skanneroppsett on the till once to see that the readers are
   found.

## The site's login

Chrome asks for nginx's login each time it starts, and the till has no keyboard to type it
on. `bin/kasse` sends it when it's saved on the machine, as one line, `user:password`:

```sh
sudo install -m 640 -g kasse /dev/null /etc/bbs/login
sudo nano /etc/bbs/login
sudo reboot
```

Only root and `kasse` can read the file, but the login also shows in the list of running
programs, so don't give others an account on the till. If Chrome asks anyway, the login in the
file is wrong or has been changed.

## The barcode scanner

It came in keyboard mode, which BBS also supports. Serial mode is better on a till: scans
arrive whatever has the focus, and never end up in a text field.

The commands are in Opticon's
[MDI-5250/5350 manual](https://www.opticon.com/support/MDI-5350/MDI-5350%20Serial%20Interface%20Software%20Manual.pdf),
and all but `SU` have been used on this scanner:

| Command | Does |
| --- | --- |
| `[C01` | Serial mode, **and resets everything else** |
| `SU` | Keyboard mode, **and resets everything else** |
| `+I` | Scan by itself when something is in front of it |
| `Z2` | Remember the settings after a restart |

The reset turns off scanning by itself. The scanner then stays dark and reads nothing,
since the till has no trigger button. In serial mode, turn it back on with (check the
port with `ls /dev/ttyACM*` first):

```sh
printf '\033[DL5+IZ2\r' | sudo tee /dev/ttyACM0 >/dev/null
```

The mode is changed by scanning a QR code with the command in it, such as
`@MENU_OPTO@ZZ@X.Z@C01@X.Z@ZZ@OTPO_UNEM@` for serial mode. Show it about 3 cm wide, 8–14 cm
from the scanner, then send the command above.

On Skanneroppsett, the scanner is "USB-seriell". The choice is stored in the browser
profile.

## On-screen keyboard

BBS has its own: turn on "Vis tastatur på skjermen" on Skanneroppsett. It then comes up when
a field is tapped, on every page but the kasse itself, which has keys where it needs them.
The choice is stored in the browser profile. It doesn't cover the Django admin, which needs
a USB keyboard, as maintenance does; one is connected already.

Ubuntu Server can run one: `wvkbd` and `squeekboard` are in 26.04's repositories and work
with sway. But both draw below fullscreen windows, so as configured above they would be
hidden behind the kasse. Using one means leaving out `fullscreen enable` and `--fullscreen`
(with no borders, a window alone on its screen fills it anyway), and finding a way to open
the keyboard by touch.

## Switching it off and on

Press the power button once and let go: the till shuts down by itself in about 10 seconds,
and the screens go dark. Holding the button down, or pulling the plug, cuts the power while
the disk is in use, and can leave errors on it.

Without `fsck.repair=yes`, such errors stop the start-up: on 2026-12-19 the till stopped with
"Failed to start systemd-fsck-root.service" and "Entering emergency mode", and never got to
BBS. With it, the check fixes what it finds and the till starts as usual. That is the right
choice for a till: the alternative is a screen nobody at the bar can do anything with. The
power button setting and the short time-out make it less likely that it comes to that,
since a shutdown that hangs is what gets people to hold the button down.

### If it stops at start-up anyway

With a USB keyboard on the till:

1. Press Enter for a shell.
2. See what the disk check found: `journalctl -u systemd-fsck-root --no-pager`
3. Look for read errors from the disk: `dmesg | grep -i -E "I/O error|ata[0-9]"`
4. Repair the root partition, answering yes to every fix. Its UUID is in the error message,
   or in `blkid`:
   `fsck -fy /dev/disk/by-uuid/<uuid>`
5. `reboot`

If step 3 shows I/O errors, or the till stops like this again soon, the SSD is wearing out:
replace it and set the till up again from this page. Before restarting, copy
`/run/initramfs/rdsosreport.txt` to a USB stick for the details. Once the till runs,
`sudo smartctl -a /dev/sda` (from `smartmontools`) shows the disk's own health record.

## Afterwards

- Updating the scripts: `sudo git -C /opt/bbs pull`. The pages themselves update with
  every deploy of the site.
- If the browser profile ever gets into a bad state, delete
  `/home/kasse/.local/share/bbs-kasse` and log in again, then choose the readers and turn
  on the keyboard on Skanneroppsett again. The readers' permissions come from the policies
  setup-readers installed, not from the profile.
