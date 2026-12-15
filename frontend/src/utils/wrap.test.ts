import assert from "node:assert/strict";
import { test } from "node:test";

import { wrapText } from "./wrap.ts";

test("text that fits stays on one line", () => {
  assert.deepEqual(wrapText("Trygve H", 8), ["Trygve H"]);
  assert.deepEqual(wrapText("Ole-Martin Ø", 12), ["Ole-Martin Ø"]);
});

test("breaks at spaces and after hyphens", () => {
  assert.deepEqual(wrapText("Trygve H", 7), ["Trygve", "H"]);
  assert.deepEqual(wrapText("Ole-Martin Ø", 8), ["Ole-", "Martin Ø"]);
  assert.deepEqual(wrapText("Ole-Martin Ø", 11), ["Ole-Martin", "Ø"]);
});

test("cuts off a word that is too long for a line", () => {
  assert.deepEqual(wrapText("Maximiliane K", 8), ["Maximil…", "K"]);
});

test("no text is no lines", () => {
  assert.deepEqual(wrapText("", 8), []);
});
