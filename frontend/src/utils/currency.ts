/** Kroner the Norwegian way, with øre when there are any: "40" and "24,95". */
export const formatCurrency = (value: number) =>
  isNaN(value) ? "" : value.toFixed(2).replace(/\.00$/, "").replace(".", ",");

/** The same for sums that can be large, with a space between the thousands: "19 152,50". */
export const formatSum = (value: number) => formatCurrency(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
