import React, { useState } from "react";

import styles from "./Stats.module.css";
import { PERIODS } from "./period";
import type { DateRange, Period } from "./period";
import { usePeriod } from "./usePeriod";

type OwnDatesProps = {
  range: DateRange;
  onChange: (range: DateRange) => void;
};

const OwnDates = ({ range, onChange }: OwnDatesProps): React.JSX.Element => {
  // What is in the fields, also while it can't be used
  const [start, setStart] = useState(range.start ?? "");
  const [end, setEnd] = useState(range.end ?? "");
  const backwards = !!start && !!end && start > end;

  const change = (event: React.ChangeEvent<HTMLInputElement>, next: { start: string; end: string }) => {
    setStart(next.start);
    setEnd(next.end);
    // While a year is being typed it goes through 0002 and 0020, which is before `min`
    const usable = !event.target.validity.rangeUnderflow && !event.target.validity.badInput;
    if (usable && !(next.start && next.end && next.start > next.end)) onChange(next);
  };

  return (
    <div className={styles.ownDates}>
      <label>
        Fra
        <input
          type="date"
          min="2000-01-01"
          value={start}
          onChange={(event) => change(event, { start: event.target.value, end })}
        />
      </label>
      <label>
        Til
        <input
          type="date"
          min="2000-01-01"
          value={end}
          onChange={(event) => change(event, { start, end: event.target.value })}
        />
      </label>
      {backwards && <p>Fra-datoen må være før eller lik til-datoen.</p>}
    </div>
  );
};

export const PeriodPicker = (): React.JSX.Element => {
  const { period, range, setPeriod, setRange } = usePeriod();
  return (
    <div className={styles.periodPicker}>
      <div className={styles.periods} role="group" aria-label="Periode">
        {(Object.keys(PERIODS) as Period[]).map((each) => (
          <button
            type="button"
            key={each}
            className={each === period ? styles.chosen : undefined}
            aria-pressed={each === period}
            onClick={() => setPeriod(each)}
          >
            {PERIODS[each]}
          </button>
        ))}
      </div>
      {period === "custom" && <OwnDates range={range} onChange={setRange} />}
    </div>
  );
};
