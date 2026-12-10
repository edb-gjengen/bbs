/** Same shape as the API's OrderLineInput; declared here so the tests needn't load the generated types. */
type OrderLineInput = { productId: string | number; amount: number };

type PricedProduct = { id: string; salePriceExt: string; salePriceInt: string };

/** What an order costs, at member prices or, for Ekstern, external prices. */
export const orderTotal = (products: PricedProduct[], order: OrderLineInput[], isExternal: boolean) =>
  order.reduce((sum, line) => {
    const product = products.find((product) => product.id === line.productId);
    if (!product) return sum;
    return sum + line.amount * Number(isExternal ? product.salePriceExt : product.salePriceInt);
  }, 0);

/** The order with one more of the product. */
export const addLine = (order: OrderLineInput[], productId: string): OrderLineInput[] =>
  order.some((line) => line.productId === productId)
    ? order.map((line) => (line.productId === productId ? { ...line, amount: line.amount + 1 } : line))
    : [...order, { productId, amount: 1 }];

/** The order with one less of the product; a line that reaches zero is dropped. */
export const removeLine = (order: OrderLineInput[], productId: string): OrderLineInput[] =>
  order
    .map((line) => (line.productId === productId ? { ...line, amount: line.amount - 1 } : line))
    .filter((line) => line.amount > 0);
