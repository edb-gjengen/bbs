import { useQuery } from "@apollo/client/react";
import { Pie, PieChart, PieLabelRenderProps, Sector, Tooltip } from "recharts";

import { ChartTooltip } from "./ChartTooltip";
import { ProductBars } from "./ProductBars";
import type { UserCount } from "./ProductBars";
import styles from "./Stats.module.css";
import { StatsView } from "./StatsView";
import { chartCharWidth, chartColor, chartStyle, chartTextColor, labelColorOn } from "./chartTheme";
import { usePeriod } from "./usePeriod";
import { usePhone } from "../../hooks/usePhone";
import { AllProductStatsDocument } from "../../types";
import { wrapText } from "../../utils/wrap";

const RADIAN = Math.PI / 180;
// Slices narrower than this are too small to hold their count
const MIN_VALUE_LABEL_ANGLE = 8;
const LABEL_LINE_HEIGHT = 15;

// The user's name goes outside the slice, at the end of its label line, and the count inside it
const renderLabel = ({
  cx,
  cy,
  midAngle = 0,
  innerRadius,
  outerRadius,
  percent = 0,
  x,
  y,
  textAnchor,
  name,
  value,
  index,
}: PieLabelRenderProps) => {
  const radius = Number(innerRadius) + (Number(outerRadius) - Number(innerRadius)) / 2;
  // The pie is in the middle of the chart, so the chart is twice as wide as cx. What is outside it is cut off.
  const chartWidth = 2 * Number(cx);
  const room = { start: chartWidth - x, end: x }[String(textAnchor)] ?? 2 * Math.min(x, chartWidth - x);
  const lines = wrapText(String(name), Math.floor(room / chartCharWidth));
  return (
    <g>
      {lines.map((line, lineIndex) => (
        <text
          key={lineIndex}
          x={x}
          y={y + (lineIndex - (lines.length - 1) / 2) * LABEL_LINE_HEIGHT}
          textAnchor={textAnchor}
          dominantBaseline="central"
          fill={chartTextColor}
        >
          {line}
        </text>
      ))}
      {percent * 360 >= MIN_VALUE_LABEL_ANGLE && (
        <text
          x={Number(cx) + radius * Math.cos(-midAngle * RADIAN)}
          y={Number(cy) + radius * Math.sin(-midAngle * RADIAN)}
          textAnchor="middle"
          dominantBaseline="central"
          fill={labelColorOn(chartColor(index))}
        >
          {value}
        </text>
      )}
    </g>
  );
};

const ProductStats = () => {
  const { period, range } = usePeriod();
  const phone = usePhone();
  const { data, loading, error } = useQuery(AllProductStatsDocument, {
    variables: { active: true, ...range },
  });

  const products = (data?.allProducts || []).map(({ id, name, userCounts }) => ({
    id,
    name,
    userCounts: userCounts as UserCount[],
  }));
  const sold = products.filter((product) => product.userCounts.length);
  const unsold = products.filter((product) => !product.userCounts.length);

  return (
    <StatsView loading={loading} error={error} empty={!sold.length}>
      <div className={styles.products}>
        {phone && sold.map(({ id, name, userCounts }) => <ProductBars key={id} name={name} userCounts={userCounts} />)}
        {!phone &&
          sold.map((product) => (
            <div key={product.id}>
              {product.name}
              <div className={styles.productChart}>
                <PieChart responsive style={chartStyle} margin={{ top: 30, right: 50, bottom: 30, left: 50 }}>
                  <Pie
                    data={product.userCounts}
                    dataKey="count"
                    nameKey="name"
                    outerRadius="80%"
                    label={renderLabel}
                    labelLine={{ stroke: "#b9a3c5" }}
                    shape={(props) => <Sector {...props} fill={chartColor(props.index)} />}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      const entry = payload[0];
                      if (!active || !entry) return null;
                      const index = product.userCounts.findIndex((uc) => uc.name === entry.name);
                      return (
                        <ChartTooltip rows={[{ name: entry.name, value: entry.value, color: chartColor(index) }]} />
                      );
                    }}
                  />
                </PieChart>
              </div>
            </div>
          ))}
      </div>
      {unsold.length > 0 && (
        <section>
          <h3>{period === "all" ? "Ikke solgt ennå" : "Ikke solgt i perioden"}</h3>
          <ul className={styles.unsold}>
            {unsold.map((product) => (
              <li key={product.id}>{product.name}</li>
            ))}
          </ul>
        </section>
      )}
    </StatsView>
  );
};
export default ProductStats;
