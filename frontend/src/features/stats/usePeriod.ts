import { useSearchParams } from "react-router-dom";

import { STATS_PERIODS, isoDate, readPeriod, readRange } from "./period";
import type { DateRange, Period } from "./period";

/** The period the page is for. It's in the page's address, so it stays when switching between the pages. */
export const usePeriod = (options = STATS_PERIODS) => {
  const [params, setParams] = useSearchParams();
  const period = readPeriod(params, options);
  const range = readRange(params, new Date(), options);

  const setRange = ({ start = "", end = "" }: DateRange) =>
    setParams({ period: "custom", from: start, to: end }, { replace: true });

  const setPeriod = (next: Period) => {
    // Own dates start out as what is already shown
    if (next === "custom") setRange({ start: range.start, end: range.end ?? isoDate(new Date()) });
    else setParams(next === options.initial ? {} : { period: next }, { replace: true });
  };

  return { period, range, setPeriod, setRange };
};
