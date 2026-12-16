import assert from "node:assert/strict";
import { test } from "node:test";

import { sortRows } from "./sort.ts";
import type { SortValue } from "./sort.ts";

const self = (value: SortValue) => value;

test("Norwegian letters are last, and capitals don't matter", () => {
  assert.deepEqual(sortRows(["Ål", "øl", "Ærlig", "brus", "Cola"], self, "ascending"), [
    "brus",
    "Cola",
    "Ærlig",
    "øl",
    "Ål",
  ]);
});

test("card IDs by character, not by the numbers in them", () => {
  assert.deepEqual(sortRows(["04AB1F883D", "04AB1F5582"], self, "ascending"), ["04AB1F5582", "04AB1F883D"]);
});

test("numbers by size, both ways", () => {
  assert.deepEqual(sortRows([100, 20, -3], self, "ascending"), [-3, 20, 100]);
  assert.deepEqual(sortRows([100, 20, -3], self, "descending"), [100, 20, -3]);
});

test("rows without a value are always last", () => {
  assert.deepEqual(sortRows(["", "b", null, "a"], self, "ascending"), ["a", "b", "", null]);
  assert.deepEqual(sortRows(["", "a", null, "b"], self, "descending"), ["b", "a", "", null]);
});

test("the list itself is left alone", () => {
  const rows = [2, 1];
  sortRows(rows, self, "ascending");
  assert.deepEqual(rows, [2, 1]);
});
