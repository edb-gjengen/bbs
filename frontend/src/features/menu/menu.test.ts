import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatAlcohol, formatPrice, formatVolume, menuLayout, nameScale, sortMenu, splitColumns } from "./menu.ts";

describe("menu texts", () => {
  it("writes volumes without needless decimals", () => {
    assert.equal(formatVolume("0.500"), "0,5 l");
    assert.equal(formatVolume("0.275"), "0,275 l");
    assert.equal(formatVolume("0.000"), "");
    assert.equal(formatVolume(null), "");
  });

  it("tells alcohol-free from unknown", () => {
    assert.equal(formatAlcohol("4.7"), "4,7 %");
    assert.equal(formatAlcohol("0.0"), "0 %");
    assert.equal(formatAlcohol(null), "");
  });

  it("writes prices like a price list", () => {
    assert.equal(formatPrice("50.0"), "50,-");
    assert.equal(formatPrice("12.5"), "12,50");
  });
});

describe("menu order", () => {
  it("is by price, as a number, then by name", () => {
    const products = [
      { name: "Jinro Soju", salePriceExt: "150.0" },
      { name: "Ægir Sumble", salePriceExt: "50.0" },
      { name: "Hansa Pilsner", salePriceExt: "50.0" },
      { name: "Urge", salePriceExt: "25.0" },
    ];
    assert.deepEqual(
      sortMenu(products).map(({ name }) => name),
      ["Urge", "Hansa Pilsner", "Ægir Sumble", "Jinro Soju"],
    );
  });
});

describe("menu layout", () => {
  const screens = { landscape: [1840, 930], portrait: [1037, 1740], small: [980, 660] };

  it("fits every product on the screen, in height and width", () => {
    for (const [width, height] of Object.values(screens)) {
      for (const count of [1, 5, 27, 40, 80, 150]) {
        const { columns, rows, fontSize, nameChars } = menuLayout(count, width, height);
        assert.ok(columns * rows >= count);
        assert.ok((rows + 1) * 1.6 * fontSize <= height + 0.01);
        assert.ok(nameChars >= 22);
      }
    }
  });

  it("uses more columns on a wide screen than on a tall one", () => {
    assert.equal(menuLayout(27, 1840, 930).columns, 2);
    assert.equal(menuLayout(27, 1037, 1740).columns, 1);
  });

  it("is unharmed by an empty menu or a screen not measured yet", () => {
    assert.deepEqual(splitColumns([], menuLayout(0, 1840, 930).rows), []);
    assert.equal(menuLayout(27, 0, 0).fontSize, 0);
  });

  it("writes long names smaller, down to a size that still can be read", () => {
    assert.equal(nameScale("Guinness", 22), 1);
    assert.equal(nameScale("x".repeat(25), 22), 22 / 25);
    assert.equal(nameScale("Hartwall Original Long Drink Grapefruit", 22), 0.72);
  });

  it("fills one column at a time", () => {
    assert.deepEqual(splitColumns([1, 2, 3, 4, 5], 3), [
      [1, 2, 3],
      [4, 5],
    ]);
  });
});
