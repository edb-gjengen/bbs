import { format, isSameYear, parseISO } from "date-fns";
import { nb } from "date-fns/locale/nb";

/** 16. des. 18:30, and with the year unless it is this one: for tables without room for more. A narrow column breaks it only before the time. */
export const formatTime = (isoDateTime: string, now = new Date()): string => {
  const time = parseISO(isoDateTime);
  return format(time, isSameYear(time, now) ? "d.\u00a0MMM HH:mm" : "d.\u00a0MMM\u00a0yyyy HH:mm", { locale: nb });
};

/** 16. des., and with the year unless it is this one: for tables without room for more. */
export const formatDay = (isoDay: string, now = new Date()): string => {
  const day = parseISO(isoDay);
  return format(day, isSameYear(day, now) ? "d.\u00a0MMM" : "d.\u00a0MMM\u00a0yyyy", { locale: nb });
};

/** 16. desember 2026 */
export const formatDate = (date: string | number): string =>
  format(typeof date === "string" ? parseISO(date) : date, "d. MMMM yyyy", { locale: nb });

/** Desember 2026, with a capital as it starts a line */
export const formatMonth = (isoDateTime: string): string => {
  const month = format(parseISO(isoDateTime), "MMMM yyyy", { locale: nb });
  return month[0].toUpperCase() + month.slice(1);
};
