import { endOfMonth, format, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";

/** By how they are written in the page's address. */
export const PERIODS = {
  all: "Alle kjøp",
  "7d": "Siste 7 dager",
  "30d": "Siste 30 dager",
  month: "Denne måneden",
  lastMonth: "Forrige måned",
  "12m": "Siste 12 måneder",
  year: "I år",
  custom: "Velg datoer",
};

export type Period = keyof typeof PERIODS;

/** What a page offers, in the order shown, and what it starts with. */
export type PeriodOptions = { choices: Period[]; initial: Period };

export const STATS_PERIODS: PeriodOptions = { choices: ["all", "7d", "30d", "12m", "year", "custom"], initial: "all" };

export const REPORT_PERIODS: PeriodOptions = {
  choices: ["all", "7d", "30d", "month", "lastMonth", "year", "custom"],
  initial: "30d",
};

/** Days as yyyy-MM-dd, both included. Without one, there is no limit that way. */
export type DateRange = { start?: string; end?: string };

export const isoDate = (date: Date) => format(date, "yyyy-MM-dd");

const dateFrom = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

export const readPeriod = (params: URLSearchParams, { choices, initial } = STATS_PERIODS): Period =>
  choices.find((period) => period === params.get("period")) ?? initial;

export const readRange = (params: URLSearchParams, today: Date, options = STATS_PERIODS): DateRange => {
  switch (readPeriod(params, options)) {
    case "7d":
      return { start: isoDate(subDays(today, 6)) };
    case "30d":
      return { start: isoDate(subDays(today, 29)) };
    case "month":
      return { start: isoDate(startOfMonth(today)) };
    case "lastMonth": {
      const lastMonth = subMonths(today, 1);
      return { start: isoDate(startOfMonth(lastMonth)), end: isoDate(endOfMonth(lastMonth)) };
    }
    case "12m":
      return { start: isoDate(subMonths(today, 12)) };
    case "year":
      return { start: isoDate(startOfYear(today)) };
    case "custom":
      return { start: dateFrom(params.get("from")), end: dateFrom(params.get("to")) };
    default:
      return {};
  }
};
