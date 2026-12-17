import { useQuery } from "@apollo/client/react";
import { useUrlSearchParams } from "use-url-search-params";

import { GQLError } from "../../components/GQLError";
import { Pager } from "../../components/Pager";
import { OrderListDocument, PurchaseListDocument, TransactionListDocument } from "../../types";
import type { OrderListQuery, PaymentMethod, TransactionListQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { formatTime } from "../../utils/time";
import { BoughtBy, BoughtWhen } from "../inventory/PurchaseCells";
import styles from "./Log.module.css";

const PAGE_SIZE = 10;

const PAID_WITH: Record<PaymentMethod, string> = {
  SALDO: "Saldo",
  KONTANT: "Kontant",
  VIPPS: "Vipps",
  BONG: "Bong",
};

const vippsTo = (recipient: { displayName: string } | null | undefined) =>
  recipient ? ` til ${recipient.displayName}` : "";

const paidWith = ({ paymentMethod, bongSum, vippsRecipient }: OrderListQuery["orderList"][number]) =>
  PAID_WITH[paymentMethod] +
  (paymentMethod === "VIPPS" ? vippsTo(vippsRecipient) : "") +
  (paymentMethod !== "BONG" && Number(bongSum) > 0 ? " og bong" : "");

/** How a deposit was paid; nothing for those from before that was recorded. */
const depositPaidWith = ({ paymentMethod, vippsRecipient }: TransactionListQuery["transactionList"][number]) =>
  paymentMethod === "VIPPS" ? `Vipps${vippsTo(vippsRecipient)}` : paymentMethod === "KONTANT" ? "Kontant" : "";

const Log = () => {
  const types = {
    orderOffset: Number,
    transactionOffset: Number,
    purchaseOffset: Number,
  };
  const [params, setParams] = useUrlSearchParams({}, types);
  const orderOffset = Number(params.orderOffset) || 0;
  const transactionOffset = Number(params.transactionOffset) || 0;
  const purchaseOffset = Number(params.purchaseOffset) || 0;
  const {
    data: newOrders,
    previousData: previousOrders,
    loading: ordersLoading,
    error: ordersError,
  } = useQuery(OrderListDocument, {
    variables: { limit: PAGE_SIZE, offset: orderOffset },
  });
  const {
    data: newTransactions,
    previousData: previousTransactions,
    loading: transactionsLoading,
    error: transactionsError,
  } = useQuery(TransactionListDocument, {
    variables: { limit: PAGE_SIZE, offset: transactionOffset },
  });
  const {
    data: newPurchases,
    previousData: previousPurchases,
    loading: purchasesLoading,
    error: purchasesError,
  } = useQuery(PurchaseListDocument, {
    variables: { limit: PAGE_SIZE, offset: purchaseOffset },
  });
  // The page before stays until the next one is here. Without it, the window would jump to the top.
  const ordersData = newOrders ?? previousOrders;
  const transactionsData = newTransactions ?? previousTransactions;
  const purchasesData = newPurchases ?? previousPurchases;
  const error = ordersError || transactionsError || purchasesError;

  if (error) return <GQLError error={error} />;
  if (!ordersData || !transactionsData || !purchasesData) return <div>Laster …</div>;

  const orders = ordersData.orderList;
  const transactions = transactionsData.transactionList;
  const purchases = purchasesData.inventoryTransactionList;

  return (
    <div className={styles.log}>
      <div>
        <h2>Ordre</h2>
        <p className={styles.about}>Det som er solgt i baren</p>
        <div className={styles.tableWrap} aria-busy={ordersLoading}>
          <table>
            <thead>
              <tr>
                <th scope="col">Når</th>
                <th scope="col">Hvem</th>
                <th scope="col">Hva</th>
                <th scope="col" className="number">
                  Sum
                </th>
                <th scope="col" className="phone-hidden">
                  Betalt med
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{formatTime(order.created)}</td>
                  <td>{order.isExternal ? "Ekstern" : order.customer?.displayName}</td>
                  <td>
                    {(order.orderlines ?? []).map((line) => (
                      <div key={line.id}>
                        {Number(line.amount)}x {line.product.name}
                        {line.bonger > 0 && ` (${line.bonger} med bong)`}
                      </div>
                    ))}
                  </td>
                  <td className="number">
                    {formatCurrency(Number(order.orderSum))}
                    <small className="phone-only">{paidWith(order)}</small>
                  </td>
                  <td className="phone-hidden">{paidWith(order)}</td>
                </tr>
              ))}
              {!orders.length && (
                <tr>
                  <td colSpan={5}>{orderOffset ? "Ingen flere ordre." : "Ingen ordre ennå."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager
          label="Bla i ordre"
          offset={orderOffset}
          total={ordersData.orderCount}
          pageSize={PAGE_SIZE}
          onOffset={(offset) => setParams({ orderOffset: offset })}
        />
      </div>
      <div>
        <h2>Innskudd</h2>
        <p className={styles.about}>Penger folk har satt inn på saldoen sin</p>
        <div className={styles.tableWrap} aria-busy={transactionsLoading}>
          <table>
            <thead>
              <tr>
                <th scope="col">Når</th>
                <th scope="col">Hvem</th>
                <th scope="col">Betalt med</th>
                <th scope="col" className="number">
                  Beløp
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((trans) => (
                <tr key={trans.id}>
                  <td>{formatTime(trans.created)}</td>
                  <td>{trans.user.displayName}</td>
                  <td>{depositPaidWith(trans)}</td>
                  <td className="number">{formatCurrency(Number(trans.amount))}</td>
                </tr>
              ))}
              {!transactions.length && (
                <tr>
                  <td colSpan={4}>{transactionOffset ? "Ingen flere innskudd." : "Ingen innskudd ennå."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager
          label="Bla i innskudd"
          offset={transactionOffset}
          total={transactionsData.transactionCount}
          pageSize={PAGE_SIZE}
          onOffset={(offset) => setParams({ transactionOffset: offset })}
        />
      </div>
      <div className={styles.purchases}>
        <h2>Varekjøp</h2>
        <p className={styles.about}>Varer som er kjøpt inn til lageret</p>
        <div className={styles.tableWrap} aria-busy={purchasesLoading}>
          <table>
            <thead>
              <tr>
                <th scope="col">Når</th>
                <th scope="col">Hvem</th>
                <th scope="col">Hva</th>
                <th scope="col" className="number">
                  Sum
                </th>
                <th scope="col" className="phone-hidden">
                  Kommentar
                </th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((purchase) => (
                <tr key={purchase.id}>
                  <td>
                    <BoughtWhen purchase={purchase} />
                  </td>
                  <td>
                    <BoughtBy purchase={purchase} />
                  </td>
                  <td>
                    {purchase.amount}x {purchase.product.name}
                    {purchase.comment && <small className="phone-only">{purchase.comment}</small>}
                  </td>
                  <td className="number">{formatCurrency(purchase.amount * Number(purchase.unitPrice))}</td>
                  <td className="phone-hidden">{purchase.comment}</td>
                </tr>
              ))}
              {!purchases.length && (
                <tr>
                  <td colSpan={5}>{purchaseOffset ? "Ingen flere varekjøp." : "Ingen varekjøp ennå."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager
          label="Bla i varekjøp"
          offset={purchaseOffset}
          total={purchasesData.inventoryTransactionCount}
          pageSize={PAGE_SIZE}
          onOffset={(offset) => setParams({ purchaseOffset: offset })}
        />
      </div>
    </div>
  );
};
export default Log;
