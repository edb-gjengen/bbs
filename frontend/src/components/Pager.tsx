import React from "react";

import { pageAt } from "../utils/pages";
import styles from "./Pager.module.css";

type PagerProps = {
  /** What is paged through, for screen readers */
  label: string;
  offset: number;
  total: number;
  pageSize: number;
  onOffset: (offset: number) => void;
};

export const Pager = ({ label, offset, total, pageSize, onOffset }: PagerProps): React.JSX.Element => {
  const { page, pages, previous, next } = pageAt(offset, total, pageSize);
  return (
    <nav className={styles.pager} aria-label={label}>
      <button
        type="button"
        aria-label="Forrige side"
        disabled={previous === undefined}
        onClick={() => onOffset(previous ?? 0)}
      >
        ⬅
      </button>
      <span>
        Side {page} av {pages}
      </span>
      <button type="button" aria-label="Neste side" disabled={next === undefined} onClick={() => onOffset(next ?? 0)}>
        ➡
      </button>
    </nav>
  );
};
