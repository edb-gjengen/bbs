import { useQuery } from "@apollo/client/react";
import { useUrlSearchParams } from "use-url-search-params";

import { GQLError } from "../../components/GQLError";
import { Pager } from "../../components/Pager";
import { OrderListDocument, TransactionListDocument } from "../../types";
import type { OrderListQuery, PaymentMethod } from "../../types";
import { formatTime } from "../../utils/time";
import styles from "./Log.module.css";

const PAGE_SIZE = 10;

const PAID_WITH: Record<PaymentMethod, string> = {
  SALDO: "Saldo",
  KONTANT: "Kontant",
  VIPPS: "Vipps",
  BONG: "Bong",
};

const paidWith = ({ paymentMethod, bongSum }: OrderListQuery["orderList"][number]) =>
  PAID_WITH[paymentMethod] + (paymentMethod !== "BONG" && Number(bongSum) > 0 ? " og bong" : "");

const Log = () => {
  const types = {
    orderOffset: Number,
    transactionOffset: Number,
  };
  const [params, setParams] = useUrlSearchParams({}, types);
  const orderOffset = Number(params.orderOffset) || 0;
  const transactionOffset = Number(params.transactionOffset) || 0;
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
  // The page before stays until the next one is here. Without it, the window would jump to the top.
  const ordersData = newOrders ?? previousOrders;
  const transactionsData = newTransactions ?? previousTransactions;
  const error = ordersError || transactionsError;

  if (error) return <GQLError error={error} />;
  if (!ordersData || !transactionsData) return <div>Laster …</div>;

  const orders = ordersData.orderList;
  const transactions = transactionsData.transactionList;

  return (
    <div className={styles.log}>
      <div>
        <h2>Ordre</h2>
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
                  <td>{order.isExternal ? "Ekstern" : `${order.customer?.firstName} ${order.customer?.lastName}`}</td>
                  <td>
                    {(order.orderlines ?? []).map((line) => (
                      <div key={line.id}>
                        {Number(line.amount)}x {line.product.name}
                        {line.bonger > 0 && ` (${line.bonger} med bong)`}
                      </div>
                    ))}
                  </td>
                  <td className="number">
                    {Number(order.orderSum)}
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
        <h2>Transaksjoner</h2>
        <div className={styles.tableWrap} aria-busy={transactionsLoading}>
          <table>
            <thead>
              <tr>
                <th scope="col">Når</th>
                <th scope="col">Hvem</th>
                <th scope="col" className="number">
                  Innskudd
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((trans) => (
                <tr key={trans.id}>
                  <td>{formatTime(trans.created)}</td>
                  <td>
                    {trans.user.firstName} {trans.user.lastName}
                  </td>
                  <td className="number">{Number(trans.amount)}</td>
                </tr>
              ))}
              {!transactions.length && (
                <tr>
                  <td colSpan={3}>{transactionOffset ? "Ingen flere innskudd." : "Ingen innskudd ennå."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager
          label="Bla i transaksjoner"
          offset={transactionOffset}
          total={transactionsData.transactionCount}
          pageSize={PAGE_SIZE}
          onOffset={(offset) => setParams({ transactionOffset: offset })}
        />
      </div>
    </div>
  );
};
export default Log;
