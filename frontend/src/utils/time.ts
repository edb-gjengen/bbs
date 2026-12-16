import { format, parseISO } from "date-fns";
import { nb } from "date-fns/locale/nb";

/** 2026-12-16 18:30, for tables without room for more */
export const formatTime = (isoDateTime: string): string => format(parseISO(isoDateTime), "yyyy-MM-dd HH:mm");

/** 16. desember 2026 */
export const formatDate = (date: string | number): string =>
  format(typeof date === "string" ? parseISO(date) : date, "d. MMMM yyyy", { locale: nb });

/** Desember 2026, with a capital as it starts a line */
export const formatMonth = (isoDateTime: string): string => {
  const month = format(parseISO(isoDateTime), "MMMM yyyy", { locale: nb });
  return month[0].toUpperCase() + month.slice(1);
};
