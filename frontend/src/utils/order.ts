/** Same shape as the API's OrderLineInput; declared here so the tests needn't load the generated types. */
type OrderLineInput = { productId: string | number; amount: number; bonger?: number };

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

/** The order with one less of the product; a line that reaches zero is dropped, and never has more bonger than units. */
export const removeLine = (order: OrderLineInput[], productId: string): OrderLineInput[] =>
  order
    .map((line) => {
      if (line.productId !== productId) return line;
      const amount = line.amount - 1;
      return line.bonger ? { ...line, amount, bonger: Math.min(line.bonger, amount) } : { ...line, amount };
    })
    .filter((line) => line.amount > 0);

/** The order with one more unit of the product paid by bong, up to the number of units. */
export const addBong = (order: OrderLineInput[], productId: string): OrderLineInput[] =>
  order.map((line) =>
    line.productId === productId ? { ...line, bonger: Math.min((line.bonger ?? 0) + 1, line.amount) } : line,
  );

/** The order with one bong less on the product. */
export const removeBong = (order: OrderLineInput[], productId: string): OrderLineInput[] =>
  order.map((line) => (line.productId === productId ? { ...line, bonger: Math.max((line.bonger ?? 0) - 1, 0) } : line));

/** What one bong pays for a unit at this price: all of it, up to the bong's value. No change is given. */
export const bongCover = (unitPrice: number, bongValue: number) => Math.min(unitPrice, bongValue);

/**
 * The order's lines at the buyer's prices, with what each costs and what its bonger cover, and the totals: the
 * same sums the server makes.
 */
export const priceOrder = <P extends PricedProduct>(
  products: P[],
  order: OrderLineInput[],
  isExternal: boolean,
  bongValue: number,
) => {
  const lines = order.flatMap((line) => {
    const product = products.find((product) => product.id === line.productId);
    if (!product) return [];
    const unitPrice = Number(isExternal ? product.salePriceExt : product.salePriceInt);
    const bonger = line.bonger ?? 0;
    return [
      {
        product,
        amount: line.amount,
        bonger,
        sum: line.amount * unitPrice,
        bongSum: bonger * bongCover(unitPrice, bongValue),
      },
    ];
  });
  const total = lines.reduce((sum, line) => sum + line.sum, 0);
  const bongSum = lines.reduce((sum, line) => sum + line.bongSum, 0);
  return { lines, total, bongSum, toPay: total - bongSum };
};
