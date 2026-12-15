import { addDays, addMonths, differenceInCalendarDays, format, isSameYear, startOfMonth } from "date-fns";
import { nb } from "date-fns/locale/nb";

const MAX_DAY_TICKS = 7;
const DAY_STEPS = [1, 2, 7, 14];

type DateTicks = { ticks: number[]; label: (date: number) => string };

const every = (first: Date, last: number, next: (date: Date) => Date) => {
  const ticks = [];
  for (let date = first; date.getTime() <= last; date = next(date)) ticks.push(date.getTime());
  return ticks;
};

/**
 * Where to put the dates along a time axis, and how to write them: the first of each month or, when the
 * axis is too short to have two of those, evenly spaced days.
 */
export const dateTicks = (first: number, last: number, now = new Date()): DateTicks => {
  const months = every(startOfMonth(addMonths(first, 1)), last, (date) => addMonths(date, 1));
  if (months.length >= 2) return { ticks: months, label: (date) => format(date, "MMM yyyy", { locale: nb }) };

  const days = differenceInCalendarDays(last, first);
  const step = DAY_STEPS.find((step) => days / step < MAX_DAY_TICKS) ?? DAY_STEPS[DAY_STEPS.length - 1];
  // The year only when it isn't obvious
  const pattern = isSameYear(last, now) ? "d. MMM" : "d. MMM yyyy";
  return {
    ticks: every(new Date(first), last, (date) => addDays(date, step)),
    label: (date) => format(date, pattern, { locale: nb }),
  };
};
