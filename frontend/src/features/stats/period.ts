import { format, startOfYear, subDays, subMonths } from "date-fns";

/** The choices in the order they are shown, by how they are written in the page's address. */
export const PERIODS = {
  all: "Alle kjøp",
  "7d": "Siste 7 dager",
  "30d": "Siste 30 dager",
  "12m": "Siste 12 måneder",
  year: "I år",
  custom: "Velg datoer",
};

export type Period = keyof typeof PERIODS;

/** Days as yyyy-MM-dd, both included. Without one, there is no limit that way. */
export type DateRange = { start?: string; end?: string };

export const isoDate = (date: Date) => format(date, "yyyy-MM-dd");

const dateFrom = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

export const readPeriod = (params: URLSearchParams): Period => {
  const period = params.get("period") ?? "all";
  return Object.hasOwn(PERIODS, period) ? (period as Period) : "all";
};

export const readRange = (params: URLSearchParams, today: Date): DateRange => {
  switch (readPeriod(params)) {
    case "7d":
      return { start: isoDate(subDays(today, 6)) };
    case "30d":
      return { start: isoDate(subDays(today, 29)) };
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
