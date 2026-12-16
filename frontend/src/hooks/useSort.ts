import { useState } from "react";

import { sortRows } from "../utils/sort";
import type { Direction, SortValue } from "../utils/sort";

/** What each column sorts by. Keep it outside the component. */
export type SortColumns<T> = Record<string, (row: T) => SortValue>;

export type Sort = {
  column: string | null;
  direction: Direction;
  /** Sorts by a column, then the other way, then back to the table's own order. */
  toggle: (column: string, first: Direction) => void;
};

/** Sorts the rows of a table by the column chosen with its `SortHeader`s. */
export const useSort = <T>(columns: SortColumns<T>) => {
  const [chosen, setChosen] = useState<{ column: string | null; direction: Direction }>({
    column: null,
    direction: "ascending",
  });
  const { column, direction } = chosen;

  const toggle = (next: string, first: Direction) => {
    if (next !== column) setChosen({ column: next, direction: first });
    else if (direction === first) setChosen({ column, direction: first === "ascending" ? "descending" : "ascending" });
    else setChosen({ column: null, direction: "ascending" });
  };

  const sorted = (rows: readonly T[]): readonly T[] => (column ? sortRows(rows, columns[column], direction) : rows);

  return { sort: { column, direction, toggle } satisfies Sort, sorted };
};
