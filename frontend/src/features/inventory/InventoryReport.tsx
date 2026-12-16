import { useQuery } from "@apollo/client/react";
import { format, subDays } from "date-fns";
import React, { useState } from "react";

import styles from "./Inventory.module.css";
import { GQLError } from "../../components/GQLError";
import { SortHeader } from "../../components/SortHeader";
import { useSort } from "../../hooks/useSort";
import type { SortColumns } from "../../hooks/useSort";
import { InventoryReportDocument } from "../../types";
import type { InventoryReportQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";

const today = () => format(new Date(), "yyyy-MM-dd");
const monthAgo = () => format(subDays(new Date(), 30), "yyyy-MM-dd");
const timestampAt = (date: string, endOfDay = false) => `${date}T${endOfDay ? "23:59:59.999999" : "00:00:00"}`;

const sortColumns: SortColumns<InventoryReportQuery["inventoryReport"]["products"][number]> = {
  name: (product) => product.productName,
  purchases: (product) => Number(product.purchaseValue),
  sales: (product) => Number(product.salesValue),
  change: (product) => Number(product.purchaseValue) - Number(product.salesValue),
};

/** The tables have no room for it on phones, where it is said once above them. */
const Kr = () => <span className="phone-hidden"> kr</span>;

const InventoryReport = () => {
  const { sort, sorted } = useSort(sortColumns);
  const [startDate, setStartDate] = useState(monthAgo);
  const [endDate, setEndDate] = useState(today);
  const [appliedRange, setAppliedRange] = useState({ startDate: monthAgo(), endDate: today() });
  const invalidRange = startDate > endDate;
  const { data, loading, error } = useQuery(InventoryReportDocument, {
    variables: {
      startTime: timestampAt(appliedRange.startDate),
      endTime: timestampAt(appliedRange.endDate, true),
    },
  });

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!invalidRange) setAppliedRange({ startDate, endDate });
  };

  if (error) return <GQLError error={error} />;

  const report = data?.inventoryReport;
  const balanceChange = report ? Number(report.balanceAtEnd) - Number(report.balanceAtStart) : 0;
  const inventoryChange = report ? Number(report.inventoryPurchases) - Number(report.productSales) : 0;

  return (
    <div>
      <h2>Varerapport</h2>
      <form className={styles.summary} onSubmit={onSubmit}>
        <label>
          Fra
          <input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>
          Til
          <input type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
        <button type="submit" disabled={invalidRange}>
          Oppdater
        </button>
      </form>
      {invalidRange && <p className={styles.error}>Startdato må være før eller lik sluttdato.</p>}
      {loading && <div>Laster …</div>}
      {report && (
        <>
          <p className="phone-only">Alle beløp er i kroner.</p>
          <section className={styles.report}>
            <h3>Beholdningsendring</h3>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <SortHeader sort={sort} column="name">
                      Vare
                    </SortHeader>
                    <SortHeader sort={sort} column="purchases" number largestFirst>
                      Innkjøp
                    </SortHeader>
                    <SortHeader sort={sort} column="sales" number largestFirst>
                      Salg
                    </SortHeader>
                    <SortHeader sort={sort} column="change" number largestFirst>
                      Endring verdi
                    </SortHeader>
                  </tr>
                </thead>
                <tbody>
                  {sorted(report.products).map((product) => (
                    <tr key={product.productId}>
                      <td>{product.productName}</td>
                      <td className="number">
                        {formatCurrency(Number(product.purchaseValue))}
                        <Kr /> <span className={styles.units}>({product.purchaseUnits} stk)</span>
                      </td>
                      <td className="number">
                        {formatCurrency(Number(product.salesValue))}
                        <Kr /> <span className={styles.units}>({product.salesUnits} stk)</span>
                      </td>
                      <td className="number">
                        {formatCurrency(Number(product.purchaseValue) - Number(product.salesValue))}
                        <Kr />
                      </td>
                    </tr>
                  ))}
                  {!report.products.length && (
                    <tr>
                      <td colSpan={4}>Ingen varetransaksjoner i perioden.</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Totalt</th>
                    <td className="number">
                      {formatCurrency(Number(report.inventoryPurchases))}
                      <Kr />
                    </td>
                    <td className="number">
                      {formatCurrency(Number(report.productSales))}
                      <Kr />
                    </td>
                    <td className="number">
                      {formatCurrency(inventoryChange)}
                      <Kr />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
          <section className={styles.report}>
            <h3>Salg etter betaling</h3>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Betalt med</th>
                    <th scope="col" className="number">
                      Beløp
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Saldo</th>
                    <td className="number">
                      {formatCurrency(Number(report.balancePurchases))}
                      <Kr />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Kontant</th>
                    <td className="number">
                      {formatCurrency(Number(report.cashSales))}
                      <Kr />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Vipps</th>
                    <td className="number">
                      {formatCurrency(Number(report.vippsSales))}
                      <Kr />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Bonger ({report.bonger} stk)</th>
                    <td className="number">
                      {formatCurrency(Number(report.bongSum))}
                      <Kr />
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Totalt</th>
                    <td className="number">
                      {formatCurrency(Number(report.orderPurchases) + Number(report.bongSum))}
                      <Kr />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
          <section className={styles.report}>
            <h3>Innskudd og kjøp</h3>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Post</th>
                    <th scope="col" className="number">
                      Saldo
                    </th>
                    <th scope="col" className="number">
                      Innskudd
                    </th>
                    <th scope="col" className="number">
                      Kjøp
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Saldo ved periodestart</th>
                    <td className="number">
                      {formatCurrency(Number(report.balanceAtStart))}
                      <Kr />
                    </td>
                    <td />
                    <td />
                  </tr>
                  <tr>
                    <th scope="row">Endring i perioden</th>
                    <td className="number">
                      {formatCurrency(balanceChange)}
                      <Kr />
                    </td>
                    <td className="number">
                      {formatCurrency(Number(report.deposits))}
                      <Kr />
                    </td>
                    <td className="number">
                      {formatCurrency(Number(report.balancePurchases))}
                      <Kr />
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Saldo ved periodeslutt</th>
                    <td className="number">
                      {formatCurrency(Number(report.balanceAtEnd))}
                      <Kr />
                    </td>
                    <td />
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default InventoryReport;
