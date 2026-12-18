import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { hue, initials, personInitials } from "../../utils/initials.ts";
import {
  addBong,
  addLine,
  beyondStock,
  bongCover,
  orderTotal,
  priceOrder,
  removeBong,
  removeLine,
} from "../../utils/order.ts";
import { appendDigit, depositAllowed, depositRoom, suggestedTopUp } from "./deposit.ts";
import { IDLE, MIN_THANKS_MS, START, THANKS_MS, nextShown, thanksEnd } from "./display.ts";
import type { DisplayBuyer, DisplayState } from "./display.ts";
import { cashSuggestions } from "./payment.ts";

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

  it("totals internal and external prices", () => {
    const order = [
      { productId: "1", amount: 2 },
      { productId: "2", amount: 1 },
      { productId: "gone", amount: 3 },
    ];
    assert.equal(orderTotal(products, order, false), 72.5);
    assert.equal(orderTotal(products, order, true), 110);
  });
});

describe("bonger", () => {
  const products = [
    { id: "beer", salePriceInt: "30.00", salePriceExt: "45.00" },
    { id: "special", salePriceInt: "60.00", salePriceExt: "75.00" },
  ];

  it("pays for one unit, up to the bong's value, giving no change", () => {
    assert.equal(bongCover(30, 50), 30);
    assert.equal(bongCover(60, 50), 50);
  });

  it("never has more bonger on a line than units", () => {
    const order = addBong(addBong(addLine([], "beer"), "beer"), "beer");
    assert.deepEqual(order, [{ productId: "beer", amount: 1, bonger: 1 }]);
    assert.deepEqual(removeBong(order, "beer"), [{ productId: "beer", amount: 1, bonger: 0 }]);
    const two = [{ productId: "beer", amount: 2, bonger: 2 }];
    assert.deepEqual(removeLine(two, "beer"), [{ productId: "beer", amount: 1, bonger: 1 }]);
  });

  it("takes what bonger cover off what is to pay, like the server", () => {
    const order = [
      { productId: "beer", amount: 2, bonger: 1 },
      { productId: "special", amount: 1, bonger: 1 },
    ];
    const priced = priceOrder(products, order, false, 50);
    assert.deepEqual(
      priced.lines.map(({ amount, bonger, sum, bongSum }) => ({ amount, bonger, sum, bongSum })),
      [
        { amount: 2, bonger: 1, sum: 60, bongSum: 30 },
        { amount: 1, bonger: 1, sum: 60, bongSum: 50 },
      ],
    );
    assert.deepEqual(
      { total: priced.total, bongSum: priced.bongSum, toPay: priced.toPay },
      { total: 120, bongSum: 80, toPay: 40 },
    );
    assert.equal(priceOrder(products, order, true, 50).toPay, 70);
  });
});

describe("cash", () => {
  it("suggests the exact amount and the notes likely handed over", () => {
    assert.deepEqual(cashSuggestions(61.5), [61.5, 100, 200, 500]);
    assert.deepEqual(cashSuggestions(28), [28, 50, 100, 200]);
    assert.deepEqual(cashSuggestions(150), [150, 200, 500, 1000]);
    assert.deepEqual(cashSuggestions(1200), [1200]);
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
    lines: Array.from({ length: lines }, () => ({ name: "Aass Bayer", amount: 1, bonger: 0, sum: 45 })),
    total: lines * 45,
    bongSum: 0,
    toPay: lines * 45,
  });
  const thanked = nextShown(START, { kind: "sold", buyer: ada, total: 90, paidWith: "SALDO", change: null }, 1000);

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

  it("gives people the initials of their first and last name", () => {
    assert.equal(personInitials({ firstName: "Anna Maria", lastName: "Berg" }), "AB");
    assert.equal(personInitials({ firstName: "åse", lastName: "" }), "Å");
    assert.equal(personInitials({ firstName: "", lastName: "" }), "");
  });

  it("get a steady colour of their own", () => {
    assert.equal(hue("Aass Bayer"), hue("Aass Bayer"));
    assert.notEqual(hue("Aass Bayer"), hue("Dahls Pils"));
    assert.ok(hue("Ægir Sumble") >= 0 && hue("Ægir Sumble") < 360);
  });
});

describe("prices with øre", () => {
  const products = [
    { id: "1", salePriceInt: "24.95", salePriceExt: "29.90" },
    { id: "2", salePriceInt: "0.10", salePriceExt: "0.20" },
  ];
  const order = [
    { productId: "1", amount: 3, bonger: 1 },
    { productId: "2", amount: 3 },
  ];

  it("adds up to whole øre", () => {
    assert.equal(orderTotal(products, order, false), 75.15);
    const { lines, total, bongSum, toPay } = priceOrder(products, order, false, 50);
    assert.deepEqual([...lines.map((line) => line.sum), total, bongSum, toPay], [74.85, 0.3, 75.15, 24.95, 50.2]);
  });
});

describe("what there isn't enough of in stock", () => {
  const products = [
    { id: "1", name: "Pils", inventoryAmount: 2 },
    { id: "2", name: "Cola", inventoryAmount: 0 },
    { id: "3", name: "IPA", inventoryAmount: -4 },
  ];

  it("is what the order has more of", () => {
    assert.deepEqual(beyondStock(products, [{ productId: "1", amount: 2 }]), []);
    assert.deepEqual(
      beyondStock(products, [
        { productId: "1", amount: 3 },
        { productId: "2", amount: 1 },
        { productId: "3", amount: 1 },
        { productId: "gone", amount: 1 },
      ]),
      [
        { name: "Pils", left: 2 },
        { name: "Cola", left: 0 },
        { name: "IPA", left: 0 },
      ],
    );
  });

  it("is never what is always in stock", () => {
    const shots = [{ id: "4", name: "Shot", inventoryAmount: 0, alwaysInStock: true }];
    assert.deepEqual(beyondStock(shots, [{ productId: "4", amount: 5 }]), []);
  });
});
