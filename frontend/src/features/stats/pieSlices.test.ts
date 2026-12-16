import assert from "node:assert/strict";
import { test } from "node:test";

import { pieSlices } from "./pieSlices.ts";

const buyers = (...counts: number[]) => counts.map((count, index) => ({ name: `Person ${index}`, count }));
const total = (slices: { count: number }[]) => slices.reduce((sum, { count }) => sum + count, 0);

test("everyone has a slice when there is room", () => {
  for (const few of [buyers(3), buyers(5, 1), buyers(4, 3, 3, 2, 2, 1, 1)]) {
    assert.deepEqual(
      pieSlices(few),
      few.map((buyer) => ({ ...buyer, shift: 0 })),
    );
  }
});

test("names that only just touch are moved apart instead of sharing a slice", () => {
  const some = buyers(2, 2, ...Array<number>(17).fill(1));
  const slices = pieSlices(some);
  assert.equal(slices.length, some.length);
  assert.ok(slices.some(({ shift }) => shift !== 0));
});

test("those who bought the least share one when it gets crowded", () => {
  const many = buyers(4, 3, 3, ...Array<number>(35).fill(1));
  const slices = pieSlices(many);
  const last = slices[slices.length - 1];
  assert.ok(slices.length > 4 && slices.length < many.length);
  assert.deepEqual(
    slices.slice(0, -1).map(({ name }) => name),
    many.slice(0, slices.length - 1).map(({ name }) => name),
  );
  assert.deepEqual(last.others, many.slice(slices.length - 1));
  assert.equal(last.name, `Andre (${last.others?.length})`);
  assert.equal(total(slices), total(many));
});

test("also with hundreds of buyers", () => {
  const slices = pieSlices(buyers(...Array<number>(500).fill(1)));
  assert.ok(slices.length > 1 && slices.length < 41);
  assert.equal(total(slices), 500);
});
