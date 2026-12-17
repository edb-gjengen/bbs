import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { decimalForApi, parseDecimal } from "./decimal.ts";

describe("typed numbers", () => {
  it("can have a comma or a point", () => {
    assert.equal(parseDecimal("24,95"), 24.95);
    assert.equal(parseDecimal("24.95"), 24.95);
    assert.equal(parseDecimal("0,275", 3), 0.275);
    assert.equal(parseDecimal(",5"), 0.5);
    assert.equal(parseDecimal("-50"), -50);
  });

  it("can have spaces, also the kind that don't break", () => {
    assert.equal(parseDecimal(" 1 250,50 "), 1250.5);
    assert.equal(parseDecimal("1 000"), 1000);
  });

  it("are read while they're being typed", () => {
    assert.equal(parseDecimal("24,"), 24);
    for (const text of ["", " ", "-", ","]) assert.ok(isNaN(parseDecimal(text)), text);
  });

  it("are refused rather than guessed at", () => {
    for (const text of ["1.250", "1,250", "1.250,50", "1,250.50", "24,9,5", "24kr", "1e3", "0x10", "Infinity"])
      assert.ok(isNaN(parseDecimal(text)), text);
  });

  it("are sent with a point", () => {
    assert.equal(decimalForApi("24,95"), "24.95");
    assert.equal(decimalForApi("1 250"), "1250");
    assert.equal(decimalForApi("0,275", 3), "0.275");
  });
});
