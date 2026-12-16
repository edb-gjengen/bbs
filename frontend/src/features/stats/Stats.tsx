import { useQuery } from "@apollo/client/react";
import clsx from "clsx";

import { ProductStatsDocument } from "../../types";
import { PurchasesOverTimeChart } from "./PurchasesOverTimeChart";
import styles from "./Stats.module.css";
import { StatsView } from "./StatsView";
import { usePeriod } from "./usePeriod";

const Stats = () => {
  const { range } = usePeriod();
  const { data, loading, error } = useQuery(ProductStatsDocument, { variables: range });

  return (
    <StatsView loading={loading && !data} error={error} empty={!data?.productStats.length}>
      <h2>Kjøp over tid</h2>
      <div className={clsx(styles.chart, styles.overview)}>
        <PurchasesOverTimeChart stats={data?.productStats || []} />
      </div>
    </StatsView>
  );
};
export default Stats;
