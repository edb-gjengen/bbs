import { parseISO, subMonths } from "date-fns";

/** What a person can have on their balance and still not be offered as a buyer */
const MIN_BALANCE = 15;

type Person = { profile?: { balance: string; lastPurchaseDate: string } | null };

/**
 * Whether it has been half a year since they last bought something. Not those who never have, who the API says
 * did it in the year 1: they may have been created just now.
 */
export const isOldTimer = ({ profile }: Person, now = new Date()): boolean => {
  if (!profile) return false;
  const last = parseISO(profile.lastPurchaseDate);
  return last.getFullYear() > 1 && last < subMonths(now, 6);
};

/** Whom to show first where one chooses who is buying: those with some money who haven't stopped coming. */
export const activeUserFilter = (user: Person, now = new Date()): boolean =>
  Number(user.profile?.balance ?? 0) >= MIN_BALANCE && !isOldTimer(user, now);
