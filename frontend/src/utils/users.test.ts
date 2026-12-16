import assert from "node:assert/strict";
import { test } from "node:test";

import { activeUserFilter, isOldTimer } from "./users.ts";

const now = new Date(2026, 11, 16);
const NEVER = "0001-01-01T00:00:00+00:00";
const person = (lastPurchaseDate: string, balance = "100.0") => ({ profile: { balance, lastPurchaseDate } });

test("old-timers have bought something, but not for half a year", () => {
  assert.equal(isOldTimer(person(NEVER), now), false);
  assert.equal(isOldTimer(person("2026-12-01T12:00:00+00:00"), now), false);
  assert.equal(isOldTimer(person("2026-05-01T12:00:00+00:00"), now), true);
});

test("someone new is offered as a buyer once they have put money in", () => {
  assert.equal(activeUserFilter(person(NEVER, "0.0"), now), false);
  assert.equal(activeUserFilter(person(NEVER, "15.0"), now), true);
});

test("buyers with little money, or who are long gone, aren't offered", () => {
  assert.equal(activeUserFilter(person("2026-12-01T12:00:00+00:00", "14.0"), now), false);
  assert.equal(activeUserFilter(person("2026-05-01T12:00:00+00:00"), now), false);
  assert.equal(activeUserFilter({ profile: null }, now), false);
});
