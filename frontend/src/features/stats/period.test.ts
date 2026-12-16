import assert from "node:assert/strict";
import { test } from "node:test";

import { REPORT_PERIODS, readPeriod, readRange } from "./period.ts";

const today = new Date(2026, 11, 16, 23, 30);
const range = (address: string) => readRange(new URLSearchParams(address), today);

test("all time unless something else is chosen", () => {
  assert.equal(readPeriod(new URLSearchParams("")), "all");
  assert.equal(readPeriod(new URLSearchParams("period=toString")), "all");
  assert.deepEqual(range(""), {});
});

test("the last days count today", () => {
  assert.deepEqual(range("period=7d"), { start: "2026-12-10" });
  assert.deepEqual(range("period=30d"), { start: "2026-11-17" });
  assert.deepEqual(range("period=12m"), { start: "2025-12-16" });
  assert.deepEqual(range("period=year"), { start: "2026-01-01" });
});

test("dates of one's own, either or both", () => {
  assert.deepEqual(range("period=custom&from=2026-01-02&to=2026-02-03"), { start: "2026-01-02", end: "2026-02-03" });
  assert.deepEqual(range("period=custom&from=2026-01-02"), { start: "2026-01-02", end: undefined });
  assert.deepEqual(range("period=custom&from=nonsense"), { start: undefined, end: undefined });
});

test("dates left in the address don't count for the other choices", () => {
  assert.deepEqual(range("period=7d&from=2020-01-01&to=2020-01-02"), { start: "2026-12-10" });
});

test("each page has its own choices", () => {
  const report = (address: string, day = today) => readRange(new URLSearchParams(address), day, REPORT_PERIODS);
  assert.deepEqual(report(""), { start: "2026-11-17" });
  assert.deepEqual(report("period=all"), {});
  assert.deepEqual(report("period=12m"), { start: "2026-11-17" });
  assert.deepEqual(report("period=month"), { start: "2026-12-01" });
  assert.deepEqual(report("period=lastMonth"), { start: "2026-11-01", end: "2026-11-30" });
  // From the last day of a long month, and over new year
  assert.deepEqual(report("period=lastMonth", new Date(2026, 2, 31)), { start: "2026-02-01", end: "2026-02-28" });
  assert.deepEqual(report("period=lastMonth", new Date(2027, 0, 5)), { start: "2026-12-01", end: "2026-12-31" });
  assert.deepEqual(range("period=lastMonth"), {});
});
