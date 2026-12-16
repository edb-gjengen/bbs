import React from "react";

import { chartTooltipStyle } from "./chartTheme";

type TooltipRow = {
  name: React.ReactNode;
  value: React.ReactNode;
  // The series colour; leave it out for rows like totals that have no mark in the chart
  color?: string;
};

type ChartTooltipProps = {
  title?: React.ReactNode;
  rows: TooltipRow[];
  /** More, below the rows */
  children?: React.ReactNode;
};

export const ChartTooltip = ({ title, rows, children }: ChartTooltipProps) => (
  <div style={chartTooltipStyle}>
    {title !== undefined && (
      <div>
        <strong>{title}</strong>
      </div>
    )}
    {rows.map((row, index) => (
      <div key={index}>
        {row.color && (
          <>
            <span style={{ background: row.color, width: 13, height: 13, display: "inline-block" }} />{" "}
          </>
        )}
        <strong>{row.value}</strong> {row.name}
      </div>
    ))}
    {children}
  </div>
);
