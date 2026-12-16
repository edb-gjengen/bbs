import { useQuery } from "@apollo/client/react";
import clsx from "clsx";
import { useUrlSearchParams } from "use-url-search-params";

import styles from "./Log.module.css";
import { GQLError } from "../../components/GQLError";
import { OrderListDocument, TransactionListDocument } from "../../types";
import type { PaymentMethod } from "../../types";
import { formatTime } from "../../utils/time";

const PAGE_SIZE = 10;

const PAID_WITH: Record<PaymentMethod, string> = {
  SALDO: "Saldo",
  KONTANT: "Kontant",
  VIPPS: "Vipps",
  BONG: "Bong",
};

const Log = () => {
  const types = {
    orderOffset: Number,
    transactionOffset: Number,
  };
  const [params, setParams] = useUrlSearchParams({}, types);
  const orderOffset = Number(params.orderOffset) || 0;
  const transactionOffset = Number(params.transactionOffset) || 0;
  const {
    data: ordersData,
    loading: ordersLoading,
    error: ordersError,
  } = useQuery(OrderListDocument, {
    variables: { offset: orderOffset },
  });
  const {
    data: transactionsData,
    loading: transactionsLoading,
    error: transactionsError,
  } = useQuery(TransactionListDocument, {
    variables: { offset: transactionOffset },
  });
  const loading = ordersLoading || transactionsLoading;
  const error = ordersError || transactionsError;

  if (loading) return <div>Laster …</div>;
  if (error) return <GQLError error={error} />;

  const orders = ordersData?.orderList || [];
  const transactions = transactionsData?.transactionList || [];

  return (
    <div className={styles.log}>
      <div>
        <h2>Ordre</h2>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th scope="col">Når</th>
                <th scope="col">Hvem</th>
                <th scope="col">Hva</th>
                <th scope="col" className="number">
                  Sum
                </th>
                <th scope="col">Betalt med</th>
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
                  <td className="number">{Number(order.orderSum)}</td>
                  <td>
                    {PAID_WITH[order.paymentMethod]}
                    {order.paymentMethod !== "BONG" && Number(order.bongSum) > 0 && " og bong"}
                  </td>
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
        <nav aria-label="Bla i ordre">
          <ul className={styles.pagination}>
            <li className={clsx({ [styles.disabled]: orderOffset <= 0 })}>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setParams({ orderOffset: Math.max(0, orderOffset - PAGE_SIZE) });
                }}
              >
                ⬅
              </a>
            </li>
            <li>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setParams({ orderOffset: Math.max(0, orderOffset + PAGE_SIZE) });
                }}
              >
                ➡
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div>
        <h2>Transaksjoner</h2>
        <div className={styles.tableWrap}>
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
        <nav aria-label="Bla i transaksjoner">
          <ul className={styles.pagination}>
            <li className={clsx({ [styles.disabled]: transactionOffset <= 0 })}>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setParams({ transactionOffset: Math.max(0, transactionOffset - PAGE_SIZE) });
                }}
              >
                ⬅
              </a>
            </li>
            <li>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setParams({ transactionOffset: Math.max(transactionOffset + PAGE_SIZE) });
                }}
              >
                ➡
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
};
export default Log;
