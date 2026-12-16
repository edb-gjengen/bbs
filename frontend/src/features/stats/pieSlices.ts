import { wrapText } from "../../utils/wrap.ts";

export type UserCount = {
  name: string;
  count: number;
};

const RADIAN = Math.PI / 180;
// Every character of IBM Plex Mono is this wide, at the charts' font size
const CHAR_WIDTH = 13 * 0.6;
export const LABEL_LINE_HEIGHT = 15;
/** How much of a line's height is empty, and can be shared with the next name */
const LINE_SPACING = 3;

// A pie in the narrowest column, as drawn in ProductStats: 300 high, with margins of 30 and 50
const CHART_WIDTH = 340;
const RADIUS = 96;
/** From the edge of the pie to the names */
const LABEL_DISTANCE = 20;
/** How far a name can be moved up or down, and still clearly belong to its slice */
const MAX_SHIFT = 16;
/** More than there is ever room for, so that hundreds of buyers don't take long */
const MAX_SLICES = 40;

type Anchor = "start" | "end" | "middle";

/** A name beside the pie, on several lines if it would end up outside the chart. */
export const labelLines = (name: string, x: number, anchor: Anchor, chartWidth: number) => {
  const room = { start: chartWidth - x, end: x, middle: 2 * Math.min(x, chartWidth - x) }[anchor];
  return wrapText(name, Math.floor(room / CHAR_WIDTH));
};

export type Slice = UserCount & {
  /** How far down its name is moved, or up when negative, to be clear of the ones beside it */
  shift: number;
  /** Those who share the slice */
  others?: UserCount[];
};

type Box = { right: boolean; from: number; to: number; y: number; height: number };

const labelBoxes = (slices: UserCount[]): Box[] => {
  const total = slices.reduce((sum, { count }) => sum + count, 0);
  let before = 0;
  return slices.map(({ name, count }) => {
    const angle = ((before + count / 2) / total) * 360 * RADIAN;
    before += count;
    const x = CHART_WIDTH / 2 + (RADIUS + LABEL_DISTANCE) * Math.cos(angle);
    const right = x >= CHART_WIDTH / 2;
    const lines = labelLines(name, x, right ? "start" : "end", CHART_WIDTH);
    // On one line, which it is in a wider chart
    const width = name.length * CHAR_WIDTH;
    return {
      right,
      from: right ? x : x - width,
      to: right ? x + width : x,
      y: -(RADIUS + LABEL_DISTANCE) * Math.sin(angle),
      height: lines.length * LABEL_LINE_HEIGHT - LINE_SPACING,
    };
  });
};

/** How far to move each name so that none are on top of each other, or undefined if there isn't room. */
const shifts = (slices: UserCount[]): number[] | undefined => {
  const boxes = labelBoxes(slices);
  const moved = boxes.map(() => 0);
  // Moving two apart can push one of them onto the next, so go on until all are clear
  for (let round = 0; round < 100; round++) {
    let clear = true;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        if (a.right !== b.right || a.from >= b.to || b.from >= a.to) continue;
        // Whichever starts out above stays above
        const [upper, lower] = a.y <= b.y ? [i, j] : [j, i];
        const missing = (a.height + b.height) / 2 - (boxes[lower].y + moved[lower] - boxes[upper].y - moved[upper]);
        if (missing <= 0.5) continue;
        moved[upper] -= missing / 2;
        moved[lower] += missing / 2;
        clear = false;
      }
    }
    if (moved.some((shift) => Math.abs(shift) > MAX_SHIFT)) return undefined;
    if (clear) return moved;
  }
  return undefined;
};

/**
 * The slices of a product's pie. Everyone has their own, unless there isn't room for their names. Then as few as
 * possible of those who bought the least share one. `userCounts` has the largest first.
 */
export const pieSlices = (userCounts: UserCount[]): Slice[] => {
  const everyone = userCounts.length <= MAX_SLICES ? shifts(userCounts) : undefined;
  if (everyone) return userCounts.map((buyer, index) => ({ ...buyer, shift: everyone[index] }));

  for (let shown = Math.min(userCounts.length - 2, MAX_SLICES); shown >= 0; shown--) {
    const others = userCounts.slice(shown);
    const count = others.reduce((sum, other) => sum + other.count, 0);
    const slices = [...userCounts.slice(0, shown), { name: `Andre (${others.length})`, count, others }];
    const moved = shifts(slices);
    if (moved) return slices.map((slice, index) => ({ ...slice, shift: moved[index] }));
  }
  return userCounts.map((buyer) => ({ ...buyer, shift: 0 }));
};
