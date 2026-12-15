import assert from "node:assert/strict";
import { test } from "node:test";

import { matchesSearch } from "./search.ts";

test("finds part of a name, whatever the case", () => {
  assert.ok(matchesSearch("Hansa Pilsner", "pils"));
  assert.ok(matchesSearch("Øyvind Ås", "øyv"));
  assert.ok(!matchesSearch("Hansa Pilsner", "ipa"));
});

test("needs every word, in any order", () => {
  assert.ok(matchesSearch("Ada Marie Lovelace", "lovelace ada"));
  assert.ok(!matchesSearch("Ada Marie Lovelace", "ada hansen"));
});

test("ignores accents, both in the name and in the search", () => {
  assert.ok(matchesSearch("Rosé", "rose"));
  assert.ok(matchesSearch("Andre", "andré"));
});

test("an empty search matches everything", () => {
  assert.ok(matchesSearch("Hansa Pilsner", ""));
  assert.ok(matchesSearch("Hansa Pilsner", "  "));
  assert.ok(matchesSearch("Hansa Pilsner", " hansa "));
});
