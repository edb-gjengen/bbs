/** Amounts the deposit tab offers as one-tap buttons, in kroner. */
export const QUICK_AMOUNTS = [50, 100, 200, 500];

const MAX_DIGITS = 4;
// The backend lets a balance land on exactly 1337, above the maximum, as an old joke
const SPECIAL_BALANCE = 1337;

/** The amount typed so far, after tapping a digit on the number pad. */
export const appendDigit = (amount: string, digit: string) => {
  if (amount.length >= MAX_DIGITS) return amount;
  return amount === "0" ? digit : amount + digit;
};

/** How much can still be put in before the balance reaches the maximum. */
export const depositRoom = (balance: number, saldoMax: number) => Math.max(0, saldoMax - balance);

export const depositAllowed = (balance: number, amount: number, saldoMax: number) =>
  amount > 0 && (balance + amount <= saldoMax || balance + amount === SPECIAL_BALANCE);

/** A round amount that covers what someone lacks for a purchase, as a starting point. */
export const suggestedTopUp = (lacking: number, step = 50) => Math.max(step, Math.ceil(lacking / step) * step);
