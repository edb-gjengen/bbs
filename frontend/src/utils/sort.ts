export type SortValue = string | number | boolean | null | undefined;
export type Direction = "ascending" | "descending";

const collator = new Intl.Collator("nb", { sensitivity: "base" });

const isEmpty = (value: SortValue) => value === null || value === undefined || value === "";

/** A sorted copy. Rows without a value are last in both directions, and equal rows keep their order. */
export const sortRows = <T>(rows: readonly T[], valueOf: (row: T) => SortValue, direction: Direction): T[] => {
  const sign = direction === "ascending" ? 1 : -1;
  return [...rows].sort((rowA, rowB) => {
    const a = valueOf(rowA);
    const b = valueOf(rowB);
    if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
    if (typeof a === "string" && typeof b === "string") return sign * collator.compare(a, b);
    return sign * (Number(a) - Number(b));
  });
};
