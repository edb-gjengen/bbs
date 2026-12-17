import React, { useEffect, useRef } from "react";

import { formatSum } from "../utils/currency";
import { parseDecimal } from "../utils/decimal";

type Props = Omit<React.ComponentProps<"input">, "type" | "value" | "ref" | "min" | "max"> & {
  value: string;
  decimals?: number;
  min?: number;
  max?: number;
};

const problemWith = (text: string, decimals: number, min: number, max: number) => {
  // Whether it can be empty is up to `required`
  if (!text.trim()) return "";
  const value = parseDecimal(text, decimals);
  if (isNaN(value)) return `Skriv et tall med høyst ${decimals} ${decimals === 1 ? "desimal" : "desimaler"}.`;
  if (value < min) return `Tallet kan ikke være under ${formatSum(min)}.`;
  if (value > max) return `Tallet kan ikke være over ${formatSum(max)}.`;
  return "";
};

/**
 * A field for a number with decimals, typed with a comma or a point and shown with a comma.
 *
 * Not type="number": there the browser's language decides, and Chrome in English turns "24,95" into 2495. The value is
 * what was typed, to be read with parseDecimal.
 */
export const DecimalInput = ({ value, decimals = 2, min = 0, max = Infinity, onChange, ...props }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const problem = problemWith(value, decimals, min, max);
  useEffect(() => {
    input.current?.setCustomValidity(problem);
  }, [problem]);

  return (
    <input
      autoComplete="off"
      {...props}
      ref={input}
      type="text"
      inputMode="decimal"
      value={value}
      onChange={(event) => {
        const { target } = event;
        if (target.value.includes(".")) {
          // Writing to the field moves the cursor to the end
          const cursor = target.selectionStart;
          target.value = target.value.replaceAll(".", ",");
          target.setSelectionRange(cursor, cursor);
        }
        onChange?.(event);
      }}
    />
  );
};
