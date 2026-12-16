import assert from "node:assert/strict";
import { test } from "node:test";

import { byLetter, isOldTimer } from "./directory.ts";
import type { Person } from "./directory.ts";

const person = (name: string, lastPurchaseDate = "0001-01-01T00:00:00+00:00"): Person => {
  const [firstName, lastName = ""] = name.split(" ");
  return { id: name, firstName, lastName, profile: { lastPurchaseDate } };
};
const listed = (...names: string[]) =>
  byLetter(names.map((name) => person(name))).map(({ letter, people }) => [letter, ...people.map(({ id }) => id)]);

test("people are under their first letter, with the Norwegian ones last", () => {
  assert.deepEqual(listed("Åse", "Øyvind", "kari B", "Ærlend", "Kari A", "Bo"), [
    ["B", "Bo"],
    ["K", "Kari A", "kari B"],
    ["Æ", "Ærlend"],
    ["Ø", "Øyvind"],
    ["Å", "Åse"],
  ]);
});

test("each letter has one heading, whatever the spelling", () => {
  assert.deepEqual(listed("Élodie", "Emil", "Aaron", "Ada"), [
    ["A", "Ada", "Aaron"],
    ["E", "Élodie", "Emil"],
  ]);
});

test("names that don't start with a letter, or are missing", () => {
  assert.deepEqual(
    listed("7-Eleven", "").map(([letter]) => letter),
    ["#"],
  );
});

test("old-timers have bought something, but not for half a year", () => {
  const now = new Date(2026, 11, 16);
  assert.equal(isOldTimer(person("Ny"), now), false);
  assert.equal(isOldTimer(person("Aktiv", "2026-12-01T12:00:00+00:00"), now), false);
  assert.equal(isOldTimer(person("Gammel", "2026-05-01T12:00:00+00:00"), now), true);
});
