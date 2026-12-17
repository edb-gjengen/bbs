import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatCurrency, formatSum } from "./currency.ts";

describe("prices", () => {
  it("have a comma, and øre only when there are any", () => {
    assert.equal(formatCurrency(40), "40");
    assert.equal(formatCurrency(24.95), "24,95");
    assert.equal(formatCurrency(2.5), "2,50");
    assert.equal(formatCurrency(-1234.5), "-1234,50");
    assert.equal(formatCurrency(NaN), "");
  });

  it("have a space between the thousands in large sums", () => {
    assert.equal(formatSum(999.5), "999,50");
    assert.equal(formatSum(19152), "19 152");
    assert.equal(formatSum(-1234567.89), "-1 234 567,89");
  });
});
