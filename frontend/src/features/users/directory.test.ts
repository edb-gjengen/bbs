import assert from "node:assert/strict";
import { test } from "node:test";

import { byLetter } from "./directory.ts";
import type { Person } from "./directory.ts";

const person = (name: string): Person => {
  const [firstName, lastName = ""] = name.split(" ");
  return { id: name, firstName, lastName };
};
const listed = (...names: string[]) =>
  byLetter(names.map(person)).map(({ letter, people }) => [letter, ...people.map(({ id }) => id)]);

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
