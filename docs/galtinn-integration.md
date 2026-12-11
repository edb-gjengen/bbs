# Linking BBS users to Galtinn (idea, not decided)

Notes from December 2026 on optionally linking BBS users to their Galtinn account, so each
person has one BBS user and nobody is entered twice. Nothing here is built. Galtinn facts
are from its main branch at `87160d4` (2026-12-03); check them again before building.

## Why

New people are typed in by hand, so the same person can end up with two BBS users, with
different spellings or a second account after a lost card. A link to Galtinn would give
each person one identity BBS can check against.

## What holds us back

- **Privacy.** Galtinn's data was collected for membership. Using it in the bar system is
  a new purpose, which the privacy policy probably has to cover. No privacy policy was
  found in the Galtinn or edb-infra repos, so its wording still has to be checked with
  whoever owns it. (This is a question to ask, not legal advice.)
- **Deletion.** A person deleted in Galtinn must not break BBS or take their balance with
  them.

## How Galtinn works, as far as it matters here

- **Identity.** Every user (`DuskenUser`, `dusken/models/users.py`) has a `uuid` that
  never changes. That is the thing to link to, not the username or email.
- **Login.** Galtinn is an OpenID Connect provider (django-oauth-toolkit, scopes `openid`,
  `profile`, `email`). A login gives name, username, email, `email_verified`, groups,
  `is_member`, `is_volunteer` and the last membership. Its validator
  (`dusken/api/oauth_validators.py`) sends all of them whatever scopes the app asks for
  (marked FIXME there), so even a minimal login hands BBS more than it needs. BBS must
  keep only what it uses.
- **Search.** `/api/users/` (`dusken/api/views/users.py`) searches by first name, last
  name, email, card number, phone and Discord ID. Only an account with
  `dusken.view_duskenuser` sees anyone but itself, and each result is the full record:
  email, phone, membership, groups, Discord.
- **Deletion.** Members can delete themselves (`/api/me/delete/`). It is a hard delete:
  it clears the phone number from their orders, deletes them from LDAP, and deletes the
  row. No other system is told; there is no webhook.
- **Cards.** Galtinn's `MemberCard` (a whole-number `card_number`) belonged to the old
  paper membership certificates, which are no longer used. They are not the cards BBS
  reads, so BBS cards stay BBS's own.
- **Where it runs.** galtinn.neuf.no, a docker compose stack on amiga, the same host as
  BBS (`edb-infra/roles/galtinn.md`). It also writes members to the LDAP directory on
  pacman every 30 minutes.

## The trap on the BBS side

Deleting a BBS user deletes their whole history: `UserProfile`, `Transaction`, `Order`
(as customer), `InventoryTransaction` and `Card` all point at the user with
`on_delete=CASCADE` (`bbs/models.py`). Their purchases would vanish from the sales
statistics too. So BBS must never delete a user because Galtinn did. Their deposits and
purchases would go, and with them the record of the money the bar owes them.

## Recommended shape: link, don't sync

1. BBS keeps its own users. The link is an optional `galtinn_uuid` on `UserProfile`,
   unique, so two BBS users can't point at the same person. Unlinked users and Ekstern
   keep working as now, and BBS keeps working while Galtinn is down.
2. Linking copies only the name, once. BBS stores nothing else from Galtinn and doesn't
   follow later changes on its own (a "fetch name again" button could, if wanted).
3. When a Galtinn user is gone, BBS drops the link and keeps the user, the balance and
   the history. A nightly job can ask Galtinn about each linked uuid. Galtinn would have
   to add a way to do that, either an endpoint that says "this uuid exists" or a
   notification on delete.
4. BBS needs its own rule for old accounts anyway (keep, anonymize, pay out balances).
   That rule should apply whether or not someone was ever linked, and should anonymize
   rather than delete, because of the trap above.

## Options for finding the person

### 1. The member links themselves with "Logg inn med Galtinn" (recommended)

When a new person is created at the bar, they are already there: staff ask their name
and scan their card. The same screen can show a QR code. The person scans it with their
phone and logs in to Galtinn, and BBS receives the uuid and name and links them.

- BBS only ever sees people who chose to link, and agreeing can be part of the login.
  This is the easiest to square with the privacy policy.
- No Galtinn credential that can read everyone lives in BBS.
- It needs: an OAuth app for BBS in Galtinn (per deployment, so bbs.neuf.no and
  stry-bbs.neuf.no each get one), an OIDC client in BBS, and a short-lived link token
  that the QR code carries, so the phone's login lands on the right new person.
- Existing users can link the same way, from the kasse or the deposit page whenever
  they're at the bar.
- Downside: no phone or no Galtinn account means no link. They still get a BBS user,
  just unlinked, as today.

### 2. Staff search Galtinn through a narrow endpoint

Galtinn gets a small endpoint for BBS: search by name, returning only uuid and name (or
a little more to tell two people apart, such as birth year or member status), behind a
permission of its own. Staff pick the person when creating them or linking a card.

- Works without the person's phone.
- It is a new use of everyone's data, not only of those who link, so the privacy policy
  most likely has to say so, or its owner has to approve.
- Needs a Galtinn change and a service account for BBS.

### 3. Staff search through Galtinn's existing users API (not recommended)

Works today with an account given `dusken.view_duskenuser`, but that account reads every
member's full record: email, phone, memberships, Discord. A leak of BBS would leak all of
Galtinn. Only as a stopgap, if ever.

### 4. Copy Galtinn's users into BBS (not recommended)

A regular import of all members. It brings the most data into BBS for the least reason,
and deletion becomes a sync problem that the cascade above makes dangerous.

### 0. Don't integrate

Keep BBS users separate. Duplicates can be reduced within BBS instead: warn when a new
name is close to an existing one, and a staff tool to merge two users (moving cards,
orders, deposits and balance to one).

## Questions to settle first

- What the privacy policy says, and who can approve an addition for BBS.
- Whether both deployments (bbs.neuf.no and stry-bbs.neuf.no) should link, and to the
  same Galtinn.
- What BBS does with old accounts and leftover balances, linked or not.
- Whether Galtinn will add a way to ask about a uuid, or to announce a deletion.
