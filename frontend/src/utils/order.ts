/** Same shape as the API's OrderLineInput; declared here so the tests needn't load the generated types. */
type OrderLineInput = { productId: string | number; amount: number; bonger?: number };

type PricedProduct = { id: string; salePriceExt: string; salePriceInt: string };

/** To whole øre: adding prices up leaves crumbs, such as 74.85000000000001. */
export const toOre = (kroner: number) => Math.round(kroner * 100) / 100;

/** What an order costs, at external prices or, for admins, internal prices. */
export const orderTotal = (products: PricedProduct[], order: OrderLineInput[], externalPrices: boolean) =>
  toOre(
    order.reduce((sum, line) => {
      const product = products.find((product) => product.id === line.productId);
      if (!product) return sum;
      return sum + line.amount * Number(externalPrices ? product.salePriceExt : product.salePriceInt);
    }, 0),
  );

/** What the order has more of than there is registered in stock, with how many are left. What is always in stock never is. */
export const beyondStock = (
  products: { id: string; name: string; inventoryAmount: number; alwaysInStock?: boolean }[],
  order: OrderLineInput[],
): { name: string; left: number }[] =>
  order.flatMap(({ productId, amount }) => {
    const product = products.find((product) => product.id === productId);
    // Below zero when more has been sold than was registered
    return product && !product.alwaysInStock && amount > product.inventoryAmount
      ? [{ name: product.name, left: Math.max(0, product.inventoryAmount) }]
      : [];
  });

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
  externalPrices: boolean,
  bongValue: number,
) => {
  const lines = order.flatMap((line) => {
    const product = products.find((product) => product.id === line.productId);
    if (!product) return [];
    const unitPrice = Number(externalPrices ? product.salePriceExt : product.salePriceInt);
    const bonger = line.bonger ?? 0;
    return [
      {
        product,
        amount: line.amount,
        bonger,
        sum: toOre(line.amount * unitPrice),
        bongSum: toOre(bonger * bongCover(unitPrice, bongValue)),
      },
    ];
  });
  const total = toOre(lines.reduce((sum, line) => sum + line.sum, 0));
  const bongSum = toOre(lines.reduce((sum, line) => sum + line.bongSum, 0));
  return { lines, total, bongSum, toPay: toOre(total - bongSum) };
};
