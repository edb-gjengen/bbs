import clsx from "clsx";
import React, { useState } from "react";

import styles from "./Stats.module.css";
import { PERIODS, STATS_PERIODS } from "./period";
import type { DateRange, Period, PeriodOptions } from "./period";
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

type PeriodPickerProps = {
  /** The same as the page gives `usePeriod` */
  options?: PeriodOptions;
};

export const PeriodPicker = ({ options = STATS_PERIODS }: PeriodPickerProps): React.JSX.Element => {
  const { period, range, setPeriod, setRange } = usePeriod(options);
  return (
    <div className={styles.periodPicker}>
      {/* The buttons take three rows on a phone */}
      <label className="phone-only">
        Periode
        <select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
          {options.choices.map((each) => (
            <option key={each} value={each}>
              {PERIODS[each]}
            </option>
          ))}
        </select>
      </label>
      <div className={clsx(styles.periods, "phone-hidden")} role="group" aria-label="Periode">
        {options.choices.map((each) => (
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
