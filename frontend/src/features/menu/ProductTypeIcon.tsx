import React from "react";

import type { ProductType } from "../../types";

const NAMES: Record<ProductType, string> = {
  BOKS: "Boks",
  FLASKE: "Flaske",
  GLASS: "Glass",
  VINGLASS: "Vinglass",
  SHOT: "Shot",
  SNACKS: "Snacks",
  SNUS: "Snus",
};

const SHAPES: Record<ProductType, React.JSX.Element> = {
  BOKS: (
    <g fill="currentColor" stroke="none">
      <path d="M8.2 1.5h7.6v1.3H8.2zM7.8 3.8h8.4l1.6 2.4H6.2z" />
      <path d="M6.2 7.2h11.6v11.6H6.2zM6.2 19.8h11.6L16.2 22.5H7.8z" />
    </g>
  ),
  FLASKE: (
    <path
      fill="currentColor"
      stroke="none"
      d="M10.2 1h3.6v1.8h-.4v4.4c0 1.7 2.6 2.6 2.6 5.4V21a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-8.4c0-2.8 2.6-3.7 2.6-5.4V2.8h-.4z"
    />
  ),
  GLASS: (
    <>
      <path d="M6 2.5h12l-1.6 19H7.6z" />
      <path d="M6.5 8.5h11l-1.1 13H7.6z" fill="currentColor" stroke="none" />
    </>
  ),
  VINGLASS: (
    <>
      <path d="M7.5 2h9c1.4 6-.6 10.5-4.5 10.5S6.1 8 7.5 2zM12 12.5V22M8 22h8" />
      <path d="M6.9 6.5h10.2c0 3.6-2 6-5.1 6s-5.1-2.4-5.1-6z" fill="currentColor" stroke="none" />
    </>
  ),
  SHOT: (
    <>
      <path d="M5.5 4h13l-2 17h-9z" />
      <path d="M6.6 10h10.8l-.9 7.5h-9z" fill="currentColor" stroke="none" />
    </>
  ),
  SNACKS: (
    <>
      <path d="M5 10.5l1.8 11.5h10.4L19 10.5zM9.5 10.5l.6 11.5M14.5 10.5l-.6 11.5" />
      <path d="M4 10.5a3.5 3.5 0 0 1 3.2-5 5 5 0 0 1 9.6 0 3.5 3.5 0 0 1 3.2 5z" fill="currentColor" />
    </>
  ),
  SNUS: (
    <>
      <ellipse cx="12" cy="8.5" rx="9.5" ry="4.5" />
      <path d="M2.5 8.5v6.5c0 2.5 4.2 4.5 9.5 4.5s9.5-2 9.5-4.5V8.5" />
      <ellipse cx="12" cy="8.5" rx="5" ry="2" fill="currentColor" stroke="none" />
    </>
  ),
};

/** What a product is served in, drawn in the text's colour and size. */
export const ProductTypeIcon = ({ type }: { type: ProductType }): React.JSX.Element => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinejoin="round"
    strokeLinecap="round"
    role="img"
    aria-label={NAMES[type]}
  >
    {SHAPES[type]}
  </svg>
);
