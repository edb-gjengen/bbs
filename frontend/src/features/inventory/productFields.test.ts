import assert from "node:assert/strict";
import { test } from "node:test";

import { typed } from "./productFields.ts";

test("decimals from the API are shown as they are typed", () => {
  assert.equal(typed("0.500"), "0,5");
  assert.equal(typed("24.95"), "24,95");
  assert.equal(typed("40.00"), "40");
  assert.equal(typed("4.7"), "4,7");
});

test("a missing decimal is an empty field", () => {
  assert.equal(typed(null), "");
  assert.equal(typed(undefined), "");
});
