import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatAlcohol,
  formatPrice,
  formatVolume,
  measureName,
  menuLayout,
  nameScale,
  sortMenu,
  splitColumns,
  fewestRows,
  groupProducts,
  symbolsWidth,
} from "./menu.ts";

describe("menu texts", () => {
  it("writes volumes without needless decimals", () => {
    assert.equal(formatVolume("0.500"), "0,5l");
    assert.equal(formatVolume("0.275"), "0,275l");
    assert.equal(formatVolume("0.000"), "");
    assert.equal(formatVolume(null), "");
  });

  it("tells alcohol-free from unknown", () => {
    assert.equal(formatAlcohol("4.7"), "4,7%");
    assert.equal(formatAlcohol("0.0"), "0%");
    assert.equal(formatAlcohol(null), "");
  });

  it("writes prices like a price list", () => {
    assert.equal(formatPrice("50.0"), "50");
    assert.equal(formatPrice("12.5"), "12,50");
  });

  it("writes ,- after whole kroner when the bar wants it", () => {
    assert.equal(formatPrice("50.0", true), "50,-");
    assert.equal(formatPrice("12.5", true), "12,50");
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

  it("is by name alone when the bar chooses it, with Æ, Ø and Å last", () => {
    const products = [
      { name: "Ølpølse", salePriceExt: "30.0" },
      { name: "Jinro Soju", salePriceExt: "150.0" },
      { name: "Ægir Sumble", salePriceExt: "50.0" },
      { name: "Hansa Pilsner", salePriceExt: "50.0" },
      { name: "Urge", salePriceExt: "25.0" },
    ];
    assert.deepEqual(
      sortMenu(products, "NAME").map(({ name }) => name),
      ["Hansa Pilsner", "Jinro Soju", "Urge", "Ægir Sumble", "Ølpølse"],
    );
  });
});

describe("menu layout", () => {
  const widthOf = (text: string) => text.length * 0.55;
  const named = (...names: string[]) => names.map((name) => measureName(name, widthOf));
  const layoutOf = (names: string[], width: number, height: number) =>
    menuLayout([{ products: named(...names) }], { numbersWidth: NUMBERS, besideName: 3.3, width, height });
  const menu = (count: number) =>
    Array.from({ length: count }, (_, n) => (n % 9 ? "Hansa Pilsner" : "Hartwall Original Long Drink Grapefruit"));
  const NUMBERS = 8;
  const screens = { landscape: [1840, 930], portrait: [1037, 1740], small: [980, 660] };

  it("fits every product on the screen, in height and width", () => {
    for (const [width, height] of Object.values(screens)) {
      for (const count of [1, 5, 27, 40, 80, 150]) {
        const { rows, fontSize, rowHeight, nameRoom } = layoutOf(menu(count), width, height);
        const columns = Math.ceil(count / rows);
        assert.ok(fontSize > 0 && columns <= 4);
        assert.ok((rows + 1) * rowHeight <= height);
        assert.ok((columns * (nameRoom.width + NUMBERS + 3.3) + (columns - 1) * 1.5) * fontSize <= width + 0.01);
        assert.ok(rowHeight >= 1.35 * fontSize - 1e-9);
        for (const name of named(...menu(count))) {
          const scale = nameScale(name, nameRoom);
          if (name.oneLine * scale <= nameRoom.width + 1e-9) continue;
          assert.ok(name.twoLines * scale <= nameRoom.width + 1e-9);
          assert.ok(2 * 1.1 * scale * fontSize <= rowHeight);
        }
      }
    }
  });

  it("uses more columns on a wide screen than on a tall one", () => {
    assert.equal(layoutOf(menu(27), 1840, 930).rows, 14);
    assert.equal(layoutOf(menu(27), 1037, 1740).rows, 27);
  });

  it("is unharmed by an empty menu or a screen not measured yet", () => {
    assert.deepEqual(splitColumns([], layoutOf([], 1840, 930).rows), []);
    assert.equal(layoutOf(menu(27), 0, 0).fontSize, 0);
  });

  it("isn't made tiny by one impossible name", () => {
    assert.ok(layoutOf([...menu(26), "W".repeat(64)], 1840, 930).fontSize > 25);
  });

  it("divides a name where the lines are most alike", () => {
    assert.deepEqual(
      measureName("aaaa bb cc", (text) => text.length),
      { oneLine: 10, twoLines: 5 },
    );
    assert.deepEqual(
      measureName("Guinness", (text) => text.length),
      { oneLine: 8, twoLines: 8 },
    );
  });

  it("writes long names smaller, or on two lines when that makes them larger", () => {
    const scale = (oneLine: number, twoLineScale = 0.7) =>
      nameScale({ oneLine, twoLines: oneLine / 2 }, { width: 12, twoLineScale });
    assert.equal(scale(4.5), 1);
    assert.equal(scale(15), 12 / 15);
    // Hardly larger on two lines, so it stays on one
    assert.equal(scale(18), 12 / 18);
    assert.equal(scale(20), 0.7);
    assert.equal(scale(15, 0.9), 0.9);
  });

  it("takes no room for symbols that aren't shown", () => {
    const widths = [symbolsWidth(true, true), symbolsWidth(true, false), symbolsWidth(false, true)];
    assert.ok(Math.abs(widths[0] - 3.3) < 1e-9);
    for (const width of widths) assert.ok(width > symbolsWidth(false, false));
  });
});

describe("menu columns", () => {
  const beer = { heading: "Øl", products: [1, 2, 3, 4] };
  const cider = { heading: "Cider", products: [5, 6] };

  it("are filled one at a time", () => {
    assert.deepEqual(splitColumns([{ products: [1, 2, 3, 4, 5] }], 3), [
      [{ heading: undefined, products: [1, 2, 3] }],
      [{ heading: undefined, products: [4, 5] }],
    ]);
  });

  it("repeat the heading of a group that goes on in the next", () => {
    assert.deepEqual(splitColumns([beer, cider], 4), [
      [{ heading: "Øl", products: [1, 2, 3] }],
      [
        { heading: "Øl", products: [4] },
        { heading: "Cider", products: [5] },
      ],
      [{ heading: "Cider", products: [6] }],
    ]);
  });

  it("don't end with a heading", () => {
    assert.deepEqual(splitColumns([beer, cider], 6), [[beer], [cider]]);
  });

  it("have as few rows as the headings allow", () => {
    assert.equal(fewestRows([beer, cider], 1), 8);
    assert.equal(fewestRows([beer, cider], 2), 5);
    assert.equal(fewestRows([{ products: [1, 2, 3, 4, 5] }], 2), 3);
    assert.equal(fewestRows([], 2), 1);
  });
});

describe("menu groups", () => {
  const names = { OL: "Øl", CIDER: "Cider" };
  const product = (name: string, menuGroup: string | null) => ({ name, menuGroup });

  it("come in a fixed order, with the rest last", () => {
    const products = [
      product("Urge", null),
      product("Somersby", "CIDER"),
      product("Borg", "OL"),
      product("Hansa", "OL"),
    ];
    assert.deepEqual(
      groupProducts(products, names).map(({ heading, products }) => [heading, ...products.map(({ name }) => name)]),
      [
        ["Øl", "Borg", "Hansa"],
        ["Cider", "Somersby"],
        ["Annet", "Urge"],
      ],
    );
  });

  it("need no heading when there is only one", () => {
    const products = [product("Urge", null), product("Solo", null)];
    assert.deepEqual(groupProducts(products, names), [{ products }]);
    assert.deepEqual(groupProducts([], names), [{ products: [] }]);
  });
});
