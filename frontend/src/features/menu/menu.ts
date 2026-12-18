import { formatCurrency } from "../../utils/currency.ts";

/** Numbers the Norwegian way, without needless decimals: "0.330" is "0,33". */
const decimal = (value: string) => String(Number(value)).replace(".", ",");

export const formatVolume = (liter?: string | null) => (Number(liter) > 0 ? `${decimal(liter!)}l` : "");

/** 0 % is worth showing; an unknown strength isn't. */
export const formatAlcohol = (percent?: string | null) => (percent != null ? `${decimal(percent)}%` : "");

/** "50" and "12,50", or "50,-" if the bar has chosen that in the settings. */
export const formatPrice = (price: string, dash = false) =>
  formatCurrency(Number(price)) + (dash && Number.isInteger(Number(price)) ? ",-" : "");

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "nb");

/** Cheapest first, then by name; or, as the bar chooses in the settings, by name alone. */
export const sortMenu = <P extends { name: string; salePriceExt: string }>(
  products: P[],
  by: "PRICE" | "NAME" = "PRICE",
): P[] =>
  [...products].sort((a, b) =>
    by === "NAME" ? byName(a, b) : Number(a.salePriceExt) - Number(b.salePriceExt) || byName(a, b),
  );

export type Section<P> = { heading?: string; products: P[] };

/** The products under their headings. Those without a group come last, and one heading alone would say nothing. */
export const groupProducts = <P extends { menuGroup?: string | null }>(
  products: P[],
  names: Record<string, string>,
  others = "Annet",
): Section<P>[] => {
  const sections = Object.entries(names).map(([group, heading]) => ({
    heading,
    products: products.filter(({ menuGroup }) => menuGroup === group),
  }));
  sections.push({ heading: others, products: products.filter(({ menuGroup }) => !menuGroup) });
  const used = sections.filter((section) => section.products.length);
  return used.length > 1 ? used : [{ products }];
};

/**
 * Splits the menu into the screen's columns, filled one at a time with `rows` in each. A heading is never the last in
 * a column, and is repeated when its products go on in the next.
 */
export const splitColumns = <P>(sections: Section<P>[], rows: number): Section<P>[][] => {
  const columns: Section<P>[][] = [];
  let left = 0;
  for (const { heading, products } of sections) {
    const headingRows = heading ? 1 : 0;
    for (let from = 0; from < products.length;) {
      if (left <= headingRows) {
        columns.push([]);
        // At least one product in each, so that it ends
        left = Math.max(rows, headingRows + 1);
      }
      const count = Math.min(left - headingRows, products.length - from);
      columns[columns.length - 1].push({ heading, products: products.slice(from, from + count) });
      from += count;
      left -= headingRows + count;
    }
  }
  return columns;
};

/** The fewest rows that put the menu in this many columns. */
export const fewestRows = <P>(sections: Section<P>[], columns: number) => {
  const lines = sections.reduce((sum, { heading, products }) => sum + products.length + (heading ? 1 : 0), 0);
  let rows = Math.max(1, Math.ceil(lines / columns));
  while (splitColumns(sections, rows).length > columns) rows++;
  return rows;
};

// Sizes in em of the menu's font. Menu.module.css has the same ones
const FLAG_WIDTH = 1.35;
const ICON_WIDTH = 1.15;
/** Between the flag or the icon and the name. */
const SYMBOLS_GAP = 0.4;
/** Before the first of them, and a little to spare. */
const EDGES = 0.4;

/** What is beside a name, whichever of the flag and the icon are shown. */
export const symbolsWidth = (flags: boolean, icons: boolean) =>
  EDGES + (flags ? FLAG_WIDTH : 0) + (icons ? ICON_WIDTH : 0) + (flags || icons ? SYMBOLS_GAP : 0);

export const COLUMN_GAP = 1.5;
/** The least a row takes. Rows get taller when there is height left, which gives long names room for two lines. */
const ROW_HEIGHT = 1.35;
const MAX_ROW_HEIGHT = 2;
/** Two lines of a name, in em of the name's own size, with a little air. */
const TWO_LINES_HEIGHT = 2.25;
/** The smallest a long name is written. */
const MIN_NAME_SCALE = 0.65;
/** How much larger a name has to get from being divided over two lines, as one line is easier to read. */
const WORTH_DIVIDING = 1.1;
/** The most room one long name can ask for, so that it doesn't make everything else small. */
const MAX_NAME_ROOM = 14;

const MAX_COLUMNS = 4;
/** With only a few products, the text needn't be larger than this share of the height. */
const MAX_FONT_SHARE = 1 / 12;
/** How many font sizes to try. */
const STEPS = 300;

/** How wide a name is at full size, on one line and divided over two. */
export type NameWidth = { oneLine: number; twoLines: number };

export const measureName = (name: string, widthOf: (text: string) => number): NameWidth => {
  const words = name.split(" ");
  const oneLine = widthOf(name);
  const divided = words
    .slice(1)
    .map((_, index) =>
      Math.max(widthOf(words.slice(0, index + 1).join(" ")), widthOf(words.slice(index + 1).join(" "))),
    );
  return { oneLine, twoLines: Math.min(oneLine, ...divided) };
};

/** The room for a name: its width in em, and the size that two lines of it can have in a row. */
export type NameRoom = { width: number; twoLineScale: number };

/** How large to write a name, on one line or two. The browser divides it when it doesn't fit on one. */
export const nameScale = ({ oneLine, twoLines }: NameWidth, room: NameRoom) => {
  const whole = Math.min(1, room.width / oneLine);
  const divided = Math.min(room.twoLineScale, room.width / twoLines);
  if (whole >= MIN_NAME_SCALE && divided < whole * WORTH_DIVIDING) return whole;
  return Math.max(MIN_NAME_SCALE, whole, divided);
};

/** Whether all of it shows at that size. */
const nameFits = ({ oneLine, twoLines }: NameWidth, { width, twoLineScale }: NameRoom) =>
  oneLine * MIN_NAME_SCALE <= width || (twoLines * MIN_NAME_SCALE <= width && twoLineScale >= MIN_NAME_SCALE);

export type MenuLayout = {
  rows: number;
  /** In pixels, like the row height. */
  fontSize: number;
  rowHeight: number;
  nameRoom: NameRoom;
};

/**
 * The columns and font size that make the names largest with every product on the screen, since nobody can scroll a
 * menu on the wall. `width` and `height` are the space for the list in pixels, `numbersWidth` and
 * `besideName` what the numbers, and the flag and icon, take in em.
 */
export const menuLayout = (
  sections: Section<NameWidth>[],
  { numbersWidth, besideName, width, height }: Record<"numbersWidth" | "besideName" | "width" | "height", number>,
): MenuLayout => {
  const names = sections.flatMap(({ products }) => products);
  let best: MenuLayout = {
    rows: Math.max(1, names.length),
    fontSize: 0,
    rowHeight: 0,
    nameRoom: { width: 0, twoLineScale: 0 },
  };
  let bestSize = 0;
  for (let columns = 1; columns <= MAX_COLUMNS; columns++) {
    const rows = fewestRows(sections, columns);
    const available = Math.floor(height / (rows + 1)); // one more for what the columns are called
    for (let step = 1; step <= STEPS; step++) {
      const fontSize = (height * MAX_FONT_SHARE * step) / STEPS;
      const columnWidth = (width / fontSize - COLUMN_GAP * (columns - 1)) / columns;
      if (ROW_HEIGHT * fontSize > available) break;
      const rowHeight = Math.min(available, MAX_ROW_HEIGHT * fontSize);
      const nameRoom = {
        width: columnWidth - besideName - numbersWidth,
        twoLineScale: Math.min(1, rowHeight / fontSize / TWO_LINES_HEIGHT),
      };
      const fits =
        nameRoom.width > 0 && (nameRoom.width >= MAX_NAME_ROOM || names.every((name) => nameFits(name, nameRoom)));
      if (!fits) continue;
      // Larger text isn't better when it leaves so little room that most names have to be written smaller
      const size = fontSize * (names.reduce((sum, name) => sum + nameScale(name, nameRoom), 0) / (names.length || 1));
      if (size <= bestSize) continue;
      bestSize = size;
      best = { rows, fontSize, rowHeight, nameRoom };
    }
  }
  return best;
};
