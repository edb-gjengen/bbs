import { parseDecimal } from "../../utils/decimal.ts";

/** Pack sizes to pick with one tap; any other is typed. */
export const COMMON_PACK_SIZES = [1, 6, 12, 24];

/** Decimals the server keeps of a unit price, so a pack's price can be worked out from it again. */
const UNIT_PRICE_DECIMALS = 4;

/** How far from the last price, up or down, a new one can be before it looks like a mistake. */
const SUSPICIOUS_CHANGE = 0.25;

export type Purchase = {
  /** Units going into stock. */
  units: number;
  unitPrice: number;
  /** What it should say at the bottom of the receipt. */
  total: number;
};

const number = (text: string) => (text.trim() === "" ? NaN : Number(text));

/** What was bought, per unit, from what the receipt says about the packs; null until all of it is filled in. */
export const purchaseFromPacks = (packSize: string, packs: string, packPrice: string): Purchase | null => {
  const [size, count] = [packSize, packs].map(number);
  const price = parseDecimal(packPrice);
  if (!Number.isInteger(size) || size < 1 || !Number.isInteger(count) || !Number.isFinite(price)) return null;
  return { units: size * count, unitPrice: price / size, total: count * price };
};

export const unitPriceForApi = (unitPrice: number) => unitPrice.toFixed(UNIT_PRICE_DECIMALS);

/** "per stk" or "per 6-pakning" */
export const perPack = (packSize: number) => (packSize > 1 ? `per ${packSize}-pakning` : "per stk");

/** How a price compares with the last one: the change in percent, and whether it's large enough to look wrong. */
export const comparePrice = (unitPrice: number, lastUnitPrice: number) => {
  const change = unitPrice / lastUnitPrice - 1;
  return { percent: Math.round(change * 100), suspicious: Math.abs(change) > SUSPICIOUS_CHANGE };
};
