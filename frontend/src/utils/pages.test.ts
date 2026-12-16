import assert from "node:assert/strict";
import { test } from "node:test";

import { pageAt } from "./pages.ts";

test("the first, a middle and the last page", () => {
  assert.deepEqual(pageAt(0, 25, 10), { page: 1, pages: 3, previous: undefined, next: 10 });
  assert.deepEqual(pageAt(10, 25, 10), { page: 2, pages: 3, previous: 0, next: 20 });
  assert.deepEqual(pageAt(20, 25, 10), { page: 3, pages: 3, previous: 10, next: undefined });
});

test("no empty page after a last one that is full", () => {
  assert.deepEqual(pageAt(10, 20, 10), { page: 2, pages: 2, previous: 0, next: undefined });
});

test("nothing to show is one page", () => {
  assert.deepEqual(pageAt(0, 0, 10), { page: 1, pages: 1, previous: undefined, next: undefined });
});

test("past the end, the way back is to the last page", () => {
  assert.deepEqual(pageAt(500, 25, 10), { page: 3, pages: 3, previous: 20, next: undefined });
});
