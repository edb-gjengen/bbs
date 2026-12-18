import { formatVolume } from "../menu/menu.ts";

/** Containers worth naming, since the same drink can come in more than one of them. */
// Keyed by ProductType, but without importing it, so the tests needn't load the generated types
const CONTAINERS: Record<string, string | undefined> = { BOKS: "boks", FLASKE: "flaske", GLASS: "glass" };

/**
 * How big a product is, "0,5l boks", so a picker tells sizes of the same drink apart. Empty when we don't know.
 */
export const productSize = (product: { volumeLiter?: string | null; productType?: string | null }) =>
  [formatVolume(product.volumeLiter), product.productType ? CONTAINERS[product.productType] : undefined]
    .filter(Boolean)
    .join(" ");

/** A product's name with its size after it: "Solo Super, 0,33l boks". */
export const nameWithSize = (product: { name: string; volumeLiter?: string | null; productType?: string | null }) => {
  const size = productSize(product);
  return size ? `${product.name}, ${size}` : product.name;
};
