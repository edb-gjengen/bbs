import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { appendDigit, depositAllowed, depositRoom, suggestedTopUp } from "./deposit.ts";
import { IDLE, MIN_THANKS_MS, START, THANKS_MS, nextShown, thanksEnd } from "./display.ts";
import type { DisplayBuyer, DisplayState } from "./display.ts";
import { hue, initials } from "./productLook.ts";
import { addLine, orderTotal, removeLine } from "../../utils/order.ts";

describe("order lines", () => {
  const products = [
    { id: "1", salePriceInt: "30.00", salePriceExt: "45.00" },
    { id: "2", salePriceInt: "12.50", salePriceExt: "20.00" },
  ];

  it("adds and counts up", () => {
    assert.deepEqual(addLine(addLine(addLine([], "1"), "2"), "1"), [
      { productId: "1", amount: 2 },
      { productId: "2", amount: 1 },
    ]);
  });

  it("counts down and drops a line at zero", () => {
    const order = [
      { productId: "1", amount: 2 },
      { productId: "2", amount: 1 },
    ];
    assert.deepEqual(removeLine(order, "1"), [
      { productId: "1", amount: 1 },
      { productId: "2", amount: 1 },
    ]);
    assert.deepEqual(removeLine(order, "2"), [{ productId: "1", amount: 2 }]);
  });

  it("totals member and external prices", () => {
    const order = [
      { productId: "1", amount: 2 },
      { productId: "2", amount: 1 },
      { productId: "gone", amount: 3 },
    ];
    assert.equal(orderTotal(products, order, false), 72.5);
    assert.equal(orderTotal(products, order, true), 110);
  });
});

describe("deposit amounts", () => {
  it("types digits on the number pad", () => {
    assert.equal(appendDigit("", "2"), "2");
    assert.equal(appendDigit("20", "0"), "200");
    assert.equal(appendDigit("0", "5"), "5");
    assert.equal(appendDigit("1000", "1"), "1000");
  });

  it("keeps the balance under the maximum", () => {
    assert.equal(depositRoom(350, 1000), 650);
    assert.equal(depositRoom(1200, 1000), 0);
    assert.equal(depositAllowed(350, 650, 1000), true);
    assert.equal(depositAllowed(350, 651, 1000), false);
    assert.equal(depositAllowed(350, 0, 1000), false);
  });

  it("allows landing on exactly 1337, like the backend", () => {
    assert.equal(depositAllowed(337, 1000, 1000), true);
  });

  it("suggests a round top-up that covers what is lacking", () => {
    assert.equal(suggestedTopUp(25), 50);
    assert.equal(suggestedTopUp(50), 50);
    assert.equal(suggestedTopUp(51), 100);
    assert.equal(suggestedTopUp(0.5), 50);
  });
});

describe("customer display", () => {
  const ada = { firstName: "Ada", fullName: "Ada Nord", balance: 215 };
  const sale = (lines: number, buyer: DisplayBuyer | null = null): DisplayState => ({
    kind: "sale",
    buyer,
    external: false,
    lines: Array.from({ length: lines }, () => ({ name: "Aass Bayer", amount: 1, sum: 45 })),
    total: lines * 45,
  });
  const thanked = nextShown(START, { kind: "sold", buyer: ada, total: 90 }, 1000);

  it("shows the kasse's state", () => {
    assert.deepEqual(nextShown(START, sale(1), 0).state, sale(1));
  });

  it("keeps a thank-you up while the kasse is idle, then goes idle", () => {
    const idle = nextShown(thanked, IDLE, 1001);
    assert.equal(idle.state.kind, "sold");
    assert.equal(thanksEnd(idle), 1000 + THANKS_MS);
    assert.equal(nextShown(idle, null, 1000 + THANKS_MS).state, IDLE);
  });

  it("an empty sale counts as idle", () => {
    assert.equal(nextShown(thanked, sale(0), 1000 + MIN_THANKS_MS).state.kind, "sold");
  });

  it("shows the next customer after the shortest thank-you", () => {
    const busy = nextShown(thanked, sale(1), 1001);
    assert.equal(busy.state.kind, "sold");
    assert.equal(thanksEnd(busy), 1000 + MIN_THANKS_MS);
    assert.deepEqual(nextShown(busy, null, 1000 + MIN_THANKS_MS).state, sale(1));
  });

  it("thanks for a deposit before the same person's sale carries on", () => {
    const deposited = nextShown(START, { kind: "deposited", buyer: ada, amount: 50 }, 0);
    const carriesOn = nextShown(deposited, sale(2, ada), 1);
    assert.equal(carriesOn.state.kind, "deposited");
    assert.deepEqual(nextShown(carriesOn, null, MIN_THANKS_MS).state, sale(2, ada));
  });
});

describe("product tiles without a photo", () => {
  it("show the first letters of the name", () => {
    assert.equal(initials("Aass Bayer"), "AB");
    assert.equal(initials("7 Fjell Hopyards IPA"), "7F");
    assert.equal(initials("ægir  sumble"), "ÆS");
    assert.equal(initials("Munkholm"), "M");
  });

  it("get a steady colour of their own", () => {
    assert.equal(hue("Aass Bayer"), hue("Aass Bayer"));
    assert.notEqual(hue("Aass Bayer"), hue("Dahls Pils"));
    assert.ok(hue("Ægir Sumble") >= 0 && hue("Ægir Sumble") < 360);
  });
});
