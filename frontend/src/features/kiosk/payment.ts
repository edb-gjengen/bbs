/** Notes and coins a customer is likely to hand over, after the exact amount. */
const LIKELY_PAID = [50, 100, 200, 500, 1000];

/** What the customer probably paid with, for the cash dialog: the exact amount and the next notes up. */
export const cashSuggestions = (toPay: number, count = 4): number[] => {
  const options = [toPay, Math.ceil(toPay / 50) * 50, ...LIKELY_PAID].filter((value) => value >= toPay);
  return [...new Set(options)].sort((a, b) => a - b).slice(0, count);
};
