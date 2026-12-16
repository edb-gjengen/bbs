import clsx from "clsx";
import React, { useEffect, useRef } from "react";

import styles from "./PeopleList.module.css";

/** As in PeopleList.module.css */
const PHONE = "(max-width: 640px)";

type PeopleListProps = {
  /** Who is chosen, or "" */
  chosen: string;
  onChange: () => void;
  className?: string;
  /** A UserCard for each person */
  children: React.ReactNode;
};

/** The people to choose from. On a phone it closes to the one chosen, with a button to choose someone else. */
export const PeopleList = ({ chosen, onChange, className, children }: PeopleListProps): React.JSX.Element => {
  // What was in view moves when the list opens or closes
  const shown = useRef(chosen);
  useEffect(() => {
    if (shown.current === chosen) return;
    shown.current = chosen;
    if (window.matchMedia(PHONE).matches) window.scrollTo({ top: 0 });
  }, [chosen]);

  return (
    <div className={clsx(styles.people, { [styles.chosen]: chosen }, className)}>
      {children}
      {chosen && (
        <button type="button" className={styles.change} onClick={onChange}>
          Bytt
        </button>
      )}
    </div>
  );
};
