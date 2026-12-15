/** Numbers the Norwegian way, without needless decimals: "0.330" is "0,33". */
const decimal = (value: string) => String(Number(value)).replace(".", ",");

export const formatVolume = (liter?: string | null) => (Number(liter) > 0 ? `${decimal(liter!)} l` : "");

/** 0 % is worth showing; an unknown strength isn't. */
export const formatAlcohol = (percent?: string | null) => (percent != null ? `${decimal(percent)} %` : "");

export const formatPrice = (price: string) => {
  const value = Number(price);
  return Number.isInteger(value) ? `${value},-` : value.toFixed(2).replace(".", ",");
};

/** Cheapest first, then by name. */
export const sortMenu = <P extends { name: string; salePriceExt: string }>(products: P[]): P[] =>
  [...products].sort((a, b) => Number(a.salePriceExt) - Number(b.salePriceExt) || a.name.localeCompare(b.name, "nb"));

// Sizes in em of the menu's font. Menu.module.css has the same ones
const ROW_HEIGHT = 1.6;
/** Everything but the name: flag, icon, volume, alcohol and price. */
const FIXED_WIDTH = 16.5;
const COLUMN_GAP = 1.5;
const CHAR_WIDTH = 0.61;
/** The smallest a long name is written; two lines of it fit in a row. */
const MIN_NAME_SCALE = 0.72;

/** The narrowest a name's column gets. Longer names are written smaller. */
const MIN_NAME_CHARS = 22;
const MIN_COLUMN_WIDTH = FIXED_WIDTH + MIN_NAME_CHARS * CHAR_WIDTH;
const MAX_COLUMNS = 4;
/** With only a few products, rows needn't be larger than this share of the height. */
const MAX_FONT_SHARE = 1 / 16;

export type MenuLayout = { columns: number; rows: number; fontSize: number; nameChars: number };

/**
 * The number of columns that gives the largest text with every product on the screen, since nobody can scroll a
 * menu on the wall. `width` and `height` are the space for the list, in pixels.
 */
export const menuLayout = (count: number, width: number, height: number): MenuLayout => {
  const layouts = Array.from({ length: MAX_COLUMNS }, (_, index) => {
    const columns = index + 1;
    const rows = Math.max(1, Math.ceil(count / columns));
    const fontSize = Math.min(
      height / ((rows + 1) * ROW_HEIGHT), // one more for the headings
      width / (columns * MIN_COLUMN_WIDTH + (columns - 1) * COLUMN_GAP),
      height * MAX_FONT_SHARE,
    );
    const columnWidth = width / fontSize / columns - (COLUMN_GAP * (columns - 1)) / columns;
    const nameChars = Math.floor((columnWidth - FIXED_WIDTH) / CHAR_WIDTH + 1e-6);
    return { columns, rows, fontSize, nameChars };
  });
  return layouts.reduce((best, layout) => (layout.fontSize > best.fontSize ? layout : best));
};

/** How large to write a name: small enough for one line, or at the smallest size, where it may take two. */
export const nameScale = (name: string, nameChars: number) =>
  Math.min(1, Math.max(MIN_NAME_SCALE, nameChars / [...name].length));

/** Splits the products into the screen's columns, filled one at a time. */
export const splitColumns = <P>(products: P[], rows: number): P[][] =>
  Array.from({ length: Math.ceil(products.length / rows) }, (_, index) =>
    products.slice(index * rows, (index + 1) * rows),
  );
