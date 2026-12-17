/**
 * A number as people type it, with either a comma or a point: "24,95", "24.95" and "1 250" all work.
 *
 * NaN when it isn't one, or has too many decimals: "1.250" is more likely a thousand than a price with three.
 */
export const parseDecimal = (text: string, maxDecimals = 2): number => {
  const match = /^-?\d*(?:[.,](\d*))?$/.exec(text.replace(/\s/g, ""));
  if (!match || !/\d/.test(text) || (match[1]?.length ?? 0) > maxDecimals) return NaN;
  return Number(match[0].replace(",", "."));
};

/** The same number the way the server wants it, with a point. */
export const decimalForApi = (text: string, maxDecimals?: number) => String(parseDecimal(text, maxDecimals));
