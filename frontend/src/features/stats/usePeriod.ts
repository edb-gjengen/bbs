import { useSearchParams } from "react-router-dom";

import { isoDate, readPeriod, readRange } from "./period";
import type { DateRange, Period } from "./period";

/** The period the statistics are for. It's in the page's address, so it stays when switching between the pages. */
export const usePeriod = () => {
  const [params, setParams] = useSearchParams();
  const period = readPeriod(params);
  const range = readRange(params, new Date());

  const setRange = ({ start = "", end = "" }: DateRange) =>
    setParams({ period: "custom", from: start, to: end }, { replace: true });

  const setPeriod = (next: Period) => {
    // Own dates start out as what is already shown
    if (next === "custom") setRange({ start: range.start, end: range.end ?? isoDate(new Date()) });
    else setParams(next === "all" ? {} : { period: next }, { replace: true });
  };

  return { period, range, setPeriod, setRange };
};
