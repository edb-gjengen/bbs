/** The fields of Ny vare and of changing a product, as typed. */
export const EMPTY = {
  name: "",
  salePriceInt: "",
  salePriceExt: "",
  productType: "",
  menuGroup: "",
  volumeLiter: "",
  alcoholPercent: "",
  country: "",
  barcode: "",
};
export type ProductFields = typeof EMPTY;

/** What the form sends, besides the product's fields. */
export type Extras = { active: boolean; removeImage: boolean };

/** A decimal from the API, "0.500", as it's typed: "0,5". */
export const typed = (value: string | null | undefined) =>
  value == null ? "" : String(Number(value)).replace(".", ",");
