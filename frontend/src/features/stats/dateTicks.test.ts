import assert from "node:assert/strict";
import { test } from "node:test";

import { dateTicks } from "./dateTicks.ts";

const day = (year: number, month: number, date: number) => new Date(year, month - 1, date).getTime();
const now = new Date(2026, 11, 16);
const labels = (first: number, last: number) => {
  const { ticks, label } = dateTicks(first, last, now);
  return ticks.map(label);
};

test("months, when there are at least two", () => {
  assert.deepEqual(labels(day(2026, 9, 20), day(2026, 12, 5)), ["okt. 2026", "nov. 2026", "des. 2026"]);
});

test("every day of a week", () => {
  assert.deepEqual(labels(day(2026, 12, 1), day(2026, 12, 3)), ["1. des.", "2. des.", "3. des."]);
});

test("evenly spaced days, also across a change to or from summer time", () => {
  assert.deepEqual(labels(day(2026, 11, 19), day(2026, 12, 15)), ["19. nov.", "26. nov.", "3. des.", "10. des."]);
  assert.deepEqual(labels(day(2026, 10, 20), day(2026, 10, 30)), [
    "20. okt.",
    "22. okt.",
    "24. okt.",
    "26. okt.",
    "28. okt.",
    "30. okt.",
  ]);
});

test("the year, when it isn't this one", () => {
  assert.deepEqual(labels(day(2024, 5, 1), day(2024, 5, 2)), ["1. mai 2024", "2. mai 2024"]);
});

test("never more than seven days", () => {
  for (let days = 1; days <= 61; days++) {
    const { ticks } = dateTicks(day(2026, 7, 2), day(2026, 7, 2 + days), now);
    assert.ok(ticks.length >= 1 && ticks.length <= 7, `${days} days: ${ticks.length}`);
  }
});
