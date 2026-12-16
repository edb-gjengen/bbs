import clsx from "clsx";
import React from "react";

import styles from "./SortHeader.module.css";
import type { Sort } from "../hooks/useSort";

type SortHeaderProps = {
  sort: Sort;
  column: string;
  children: React.ReactNode;
  /** A column of numbers, which is right-aligned */
  number?: boolean;
  className?: string;
  /** Start with the largest or newest, rather than from A or the smallest */
  largestFirst?: boolean;
};

export const SortHeader = ({
  sort,
  column,
  children,
  number,
  className,
  largestFirst,
}: SortHeaderProps): React.JSX.Element => {
  const direction = sort.column === column ? sort.direction : undefined;
  return (
    <th scope="col" className={clsx({ number }, className)} aria-sort={direction}>
      <button
        type="button"
        className={styles.button}
        onClick={() => sort.toggle(column, largestFirst ? "descending" : "ascending")}
      >
        {children}
        <span className={clsx(styles.arrow, { [styles.chosen]: direction })} aria-hidden>
          {direction === undefined ? "↕" : direction === "ascending" ? "↑" : "↓"}
        </span>
      </button>
    </th>
  );
};
