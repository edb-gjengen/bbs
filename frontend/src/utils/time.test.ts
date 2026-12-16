import assert from "node:assert/strict";
import { test } from "node:test";

import { formatDate, formatMonth, formatTime } from "./time.ts";

test("dates with the month's name", () => {
  assert.equal(formatDate("2026-12-06T18:05:00"), "6. desember 2026");
  assert.equal(formatDate(new Date(2026, 4, 17).getTime()), "17. mai 2026");
  assert.equal(formatMonth("2026-03-01T00:00:00"), "Mars 2026");
});

test("a short one for narrow tables", () => {
  assert.equal(formatTime("2026-12-06T18:05:00"), "2026-12-06 18:05");
});
