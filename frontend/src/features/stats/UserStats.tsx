import { useQuery } from "@apollo/client/react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";

import { SearchField } from "../../components/SearchField";
import { UserStatsDocument } from "../../types";
import { formatSum } from "../../utils/currency";
import { matchesSearch } from "../../utils/search";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./Stats.module.css";
import { StatsView } from "./StatsView";
import {
  axisLabelStyle,
  axisProps,
  chartColor,
  chartStyle,
  chartTextColor,
  gridStroke,
  tooltipCursor,
} from "./chartTheme";
import { usePeriod } from "./usePeriod";

const PAGE_SIZE = 10;
const BAR_HEIGHT = 44;
// The axis below the bars, with its label
const AXIS_HEIGHT = 70;

const formatKroner = (value: number) => `${formatSum(value)} kr`;

const UserStats = () => {
  const { range } = usePeriod();
  const { data, loading, error } = useQuery(UserStatsDocument, { variables: range });
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const onSearch = (value: string) => {
    setSearch(value);
    setLimit(PAGE_SIZE);
  };

  const buyers = (data?.allUsers || [])
    .map((user) => ({ ...user, total: Number(user.profile?.orderSumTotal || 0) }))
    .filter((user) => user.total > 0)
    .sort((a, b) => b.total - a.total)
    .map(({ firstName, lastName, total }, index) => ({
      // The place among everyone, also in a search. It keeps two people with the same label apart too.
      label: `${index + 1}. ${firstName}${lastName ? ` ${lastName[0]}.` : ""}`,
      fullName: `${firstName} ${lastName}`.trim(),
      total,
    }));
  const found = buyers.filter((user) => matchesSearch(user.fullName, search));
  const shown = found.slice(0, limit);

  return (
    <StatsView loading={loading && !data} error={error} empty={!buyers.length}>
      <h3>Hvem har kjøpt for mest?</h3>
      <SearchField label="Søk etter person" placeholder="Søk på navn" value={search} onChange={onSearch} />
      {shown.length ? (
        <div className={styles.chart} style={{ height: shown.length * BAR_HEIGHT + AXIS_HEIGHT }}>
          <BarChart
            responsive
            style={chartStyle}
            data={shown}
            layout="vertical"
            barCategoryGap="15%"
            margin={{ top: 10, right: 90, bottom: 30, left: 10 }}
          >
            <CartesianGrid stroke={gridStroke} horizontal={false} />
            <XAxis
              {...axisProps}
              type="number"
              label={{ value: "Kjøp totalt (kr)", position: "bottom", offset: 10, style: axisLabelStyle }}
            />
            <YAxis {...axisProps} type="category" dataKey="label" width={150} interval={0} tickLine={false} />
            <Tooltip
              cursor={tooltipCursor}
              content={({ active, payload }) => {
                const entry = payload[0];
                if (!active || !entry) return null;
                return (
                  <ChartTooltip
                    rows={[
                      { name: entry.payload.fullName, value: formatKroner(entry.payload.total), color: chartColor(0) },
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="total" fill={chartColor(0)}>
              <LabelList
                dataKey="total"
                position="right"
                fill={chartTextColor}
                formatter={(total) => formatKroner(Number(total))}
              />
            </Bar>
          </BarChart>
        </div>
      ) : (
        <p>Fant ingen med det navnet som har kjøpt noe.</p>
      )}
      {found.length > shown.length && (
        <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)}>
          Vis flere ({found.length - shown.length} til)
        </button>
      )}
    </StatsView>
  );
};

export default UserStats;
