import { useState } from "react";
import { Pie, PieChart, PieLabelRenderProps, Sector, Tooltip } from "recharts";

import { ChartTooltip } from "./ChartTooltip";
import styles from "./Stats.module.css";
import { chartColor, chartStyle, chartTextColor, labelColorOn, otherColor } from "./chartTheme";
import { LABEL_LINE_HEIGHT, labelLines } from "./pieSlices";
import type { Slice } from "./pieSlices";

const RADIAN = Math.PI / 180;
// Slices narrower than this are too small to hold their count
const MIN_VALUE_LABEL_ANGLE = 8;

const sliceColor = (slice: Slice, index: number) => (slice.others ? otherColor : chartColor(index));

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
  payload,
}: PieLabelRenderProps) => {
  const radius = Number(innerRadius) + (Number(outerRadius) - Number(innerRadius)) / 2;
  // The pie is in the middle of the chart, so the chart is twice as wide as cx. What is outside it is cut off.
  const lines = labelLines(String(name), x, textAnchor as "start" | "end" | "middle", 2 * Number(cx));
  return (
    // In Firefox, the glow around the text would keep the mouse from reaching the slices
    <g pointerEvents="none">
      {lines.map((line, lineIndex) => (
        <text
          key={lineIndex}
          x={x}
          y={y + (payload as Slice).shift + (lineIndex - (lines.length - 1) / 2) * LABEL_LINE_HEIGHT}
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
          fill={labelColorOn(sliceColor(payload, index))}
        >
          {value}
        </text>
      )}
    </g>
  );
};

// From the slice to its name, wherever that is moved to
const renderLabelLine = ({ points, payload }: { points: { x: number; y: number }[]; payload: Slice }) => (
  <line x1={points[0].x} y1={points[0].y} x2={points[1].x} y2={points[1].y + payload.shift} stroke="#b9a3c5" />
);

/** From the mouse to the box about the slice below it */
const TOOLTIP_DISTANCE = 14;
/** Room for the largest box. Closer to the edge of the window than this, it goes on the other side of the mouse. */
const TOOLTIP_ROOM = { width: 340, height: 160 };

const START = { x: 0, y: 0, left: false, above: false };

/** Who bought a product */
export const ProductPie = ({ slices }: { slices: Slice[] }) => {
  // Recharts puts the box in the middle of the slice, where it covers the others
  const [mouse, setMouse] = useState(START);

  return (
    <PieChart
      responsive
      style={chartStyle}
      margin={{ top: 30, right: 50, bottom: 30, left: 50 }}
      onMouseMove={(_, event) => {
        const chart = event.currentTarget.getBoundingClientRect();
        setMouse({
          x: event.clientX - chart.left,
          y: event.clientY - chart.top,
          left: event.clientX + TOOLTIP_ROOM.width > window.innerWidth,
          above: event.clientY + TOOLTIP_ROOM.height > window.innerHeight,
        });
      }}
    >
      <Pie
        data={slices}
        dataKey="count"
        nameKey="name"
        outerRadius="80%"
        label={renderLabel}
        labelLine={renderLabelLine}
        shape={(props) => <Sector {...props} fill={sliceColor(props.payload, props.index)} />}
      />
      <Tooltip
        position={{ x: mouse.x, y: mouse.y }}
        isAnimationActive={false}
        content={({ active, payload }) => {
          const entry = payload[0];
          if (!active || !entry) return null;
          // A copy, so it's found by what is in it. Two people can have the same name.
          const slice: Slice = entry.payload;
          const index = slices.findIndex(({ name, shift }) => name === slice.name && shift === slice.shift);
          const others = slice.others?.map(({ name, count }) => `${name}: ${count}`).join(", ");
          const x = mouse.left ? `calc(-100% - ${TOOLTIP_DISTANCE}px)` : `${TOOLTIP_DISTANCE}px`;
          const y = mouse.above ? `calc(-100% - ${TOOLTIP_DISTANCE}px)` : `${TOOLTIP_DISTANCE}px`;
          return (
            <div style={{ transform: `translate(${x}, ${y})` }}>
              <ChartTooltip rows={[{ name: entry.name, value: entry.value, color: sliceColor(slice, index) }]}>
                {others && <div className={styles.others}>{others}</div>}
              </ChartTooltip>
            </div>
          );
        }}
      />
    </PieChart>
  );
};
