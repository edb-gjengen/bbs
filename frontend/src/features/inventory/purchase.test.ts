import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { comparePrice, perPack, purchaseFromPacks, unitPriceForApi } from "./purchase.ts";

describe("purchases in packs", () => {
  it("works out units and unit price from the receipt", () => {
    const purchase = purchaseFromPacks("6", "2", "119.90")!;
    assert.equal(purchase.units, 12);
    assert.equal(unitPriceForApi(purchase.unitPrice), "19.9833");
    assert.equal(purchase.total, 239.8);
  });

  it("reads the price with a comma too", () => {
    assert.equal(purchaseFromPacks("6", "2", "119,90")?.total, 239.8);
    assert.equal(purchaseFromPacks("1", "1", "24,95")?.total, 24.95);
  });

  it("gives the pack's price back from the unit price that's stored", () => {
    for (const [size, price] of [
      [6, 119.9],
      [12, 251.35],
      [24, 499.95],
    ]) {
      const stored = Number(unitPriceForApi(purchaseFromPacks(String(size), "1", String(price))!.unitPrice));
      assert.equal((stored * size).toFixed(2), price.toFixed(2));
    }
  });

  it("leaves single units as they are, also when taken out of stock", () => {
    assert.deepEqual(purchaseFromPacks("1", "3", "12.5"), { units: 3, unitPrice: 12.5, total: 37.5 });
    assert.equal(purchaseFromPacks("1", "-2", "0")?.units, -2);
  });

  it("waits until everything is filled in", () => {
    assert.equal(purchaseFromPacks("6", "", "119.90"), null);
    assert.equal(purchaseFromPacks("6", "2", ""), null);
    assert.equal(purchaseFromPacks("0", "2", "119.90"), null);
    assert.equal(purchaseFromPacks("", "2", "119.90"), null);
  });

  it("names the pack", () => {
    assert.equal(perPack(1), "per stk");
    assert.equal(perPack(6), "per 6-pakning");
  });
});

describe("comparing with the last price", () => {
  it("accepts an ordinary price change", () => {
    assert.deepEqual(comparePrice(21, 20), { percent: 5, suspicious: false });
    assert.equal(comparePrice(20, 20).percent, 0);
  });

  it("notices a pack's price entered as a unit's, and the other way round", () => {
    assert.deepEqual(comparePrice(120, 20), { percent: 500, suspicious: true });
    assert.ok(comparePrice(20 / 6, 20).suspicious);
  });
});
