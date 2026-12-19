import { useQuery } from "@apollo/client/react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { GQLError } from "../../components/GQLError";
import { Pager } from "../../components/Pager";
import { SortHeader } from "../../components/SortHeader";
import { useSort } from "../../hooks/useSort";
import type { SortColumns } from "../../hooks/useSort";
import { InventoryPageDocument } from "../../types";
import type { InventoryPageQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { formatTime } from "../../utils/time";
import styles from "./Inventory.module.css";
import { BoughtBy, BoughtWhen } from "./PurchaseCells";
import { perPack } from "./purchase";

const PAGE_SIZE = 20;

const sortColumns: SortColumns<InventoryPageQuery["allProducts"][number]> = {
  name: (product) => product.name,
  country: (product) => product.country?.name,
  amount: (product) => (product.alwaysInStock ? Infinity : product.inventoryAmount),
  price: (product) => Number(product.wholesaleUnitPrice),
  value: (product) => Number(product.wholesaleValue),
  active: (product) => product.active,
  updated: (product) => product.updated,
};

const Inventory = () => {
  const { sort, sorted } = useSort(sortColumns);
  const [offset, setOffset] = useState(0);
  const {
    data: newData,
    previousData,
    loading,
    error,
  } = useQuery(InventoryPageDocument, {
    variables: { limit: PAGE_SIZE, offset },
  });

  // The page before stays until the next one is here. Without it, the window would jump to the top.
  const data = newData ?? previousData;

  if (loading && !data) return <div>Laster …</div>;
  if (error) return <GQLError error={error} />;

  const products = [...(data?.allProducts || [])].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      Number(a.alwaysInStock) - Number(b.alwaysInStock) ||
      a.inventoryAmount - b.inventoryAmount ||
      a.name.localeCompare(b.name),
  );
  // What is always in stock isn't counted
  const activeProducts = products.filter((product) => product.active && !product.alwaysInStock);
  const transactions = data?.inventoryTransactionList || [];

  return (
    <div>
      <h2>Varebeholdning</h2>
      <div className={styles.summary}>
        <div>
          Antall aktive varer:{" "}
          <strong>{activeProducts.reduce((total, product) => total + product.inventoryAmount, 0)}</strong>
        </div>
        <div>
          Innkjøpsverdi:{" "}
          <strong>
            {formatCurrency(activeProducts.reduce((total, product) => total + Number(product.wholesaleValue), 0))} kr
          </strong>
        </div>
      </div>
      <section className={styles.section}>
        <div className={styles.summary}>
          <h3>Varer</h3>
          <Link className="btn-primary" to="/inventory/add">
            Registrer varetransaksjon
          </Link>
          <Link className="btn-primary" to="/inventory/new">
            + Ny vare
          </Link>
          <Link className="tap-target" to="/report">
            Åpne rapport
          </Link>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <SortHeader sort={sort} column="name">
                  Vare
                </SortHeader>
                <SortHeader sort={sort} column="country" className="phone-hidden">
                  Land
                </SortHeader>
                <SortHeader sort={sort} column="amount" number largestFirst>
                  Beholdning
                </SortHeader>
                <SortHeader sort={sort} column="price" className="phone-hidden" number largestFirst>
                  Innkjøpspris
                </SortHeader>
                <SortHeader sort={sort} column="value" number largestFirst>
                  Verdi
                </SortHeader>
                <SortHeader sort={sort} column="active" className="phone-hidden" largestFirst>
                  I salg
                </SortHeader>
                <SortHeader sort={sort} column="updated" className="phone-hidden" largestFirst>
                  Sist oppdatert
                </SortHeader>
              </tr>
            </thead>
            <tbody>
              {sorted(products).map((product) => (
                <tr key={product.id} className={!product.active ? styles.inactive : undefined}>
                  <td>
                    <Link to={`/inventory/${product.id}/edit`} title="Endre varen">
                      {product.name}
                    </Link>
                    {!product.active && <small className="phone-only">Ikke i salg</small>}
                  </td>
                  <td className="phone-hidden">
                    {product.country && `${product.country.flag} ${product.country.name}`}
                  </td>
                  <td className="number">{product.alwaysInStock ? "Alltid" : product.inventoryAmount}</td>
                  <td className="number phone-hidden">{formatCurrency(Number(product.wholesaleUnitPrice))} kr</td>
                  <td className="number">
                    {formatCurrency(Number(product.wholesaleValue))} kr
                    <small className="phone-only">à {formatCurrency(Number(product.wholesaleUnitPrice))} kr</small>
                  </td>
                  <td className="phone-hidden">{product.active ? "Ja" : "Nei"}</td>
                  <td className="phone-hidden">{formatTime(product.updated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={styles.transactions}>
        <h3>Varetransaksjoner</h3>
        <div className={styles.tableWrap} aria-busy={loading}>
          <table>
            <thead>
              <tr>
                <th scope="col">Når</th>
                <th scope="col">Vare</th>
                <th scope="col" className="number">
                  Antall
                </th>
                <th scope="col" className="number">
                  <span className="phone-hidden">Enhetspris</span>
                  <span className="phone-only">Pris</span>
                </th>
                <th scope="col" className="phone-hidden">
                  Hvem
                </th>
                <th scope="col" className="phone-hidden">
                  Kommentar
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td>
                    <BoughtWhen purchase={transaction} />
                  </td>
                  <td>
                    {transaction.product.name}
                    <small className="phone-only">
                      <BoughtBy purchase={transaction} />
                    </small>
                    {transaction.comment && <small className="phone-only">{transaction.comment}</small>}
                  </td>
                  <td className="number">{transaction.amount}</td>
                  <td className="number">
                    {formatCurrency(Number(transaction.unitPrice))} kr
                    {transaction.packSize > 1 && (
                      <small className={styles.packPrice}>
                        {formatCurrency(Number(transaction.unitPrice) * transaction.packSize)} kr{" "}
                        {perPack(transaction.packSize)}
                      </small>
                    )}
                  </td>
                  <td className="phone-hidden">
                    <BoughtBy purchase={transaction} />
                  </td>
                  <td className="phone-hidden">{transaction.comment}</td>
                </tr>
              ))}
              {!transactions.length && (
                <tr>
                  <td colSpan={6}>Ingen varetransaksjoner ennå.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pager
          label="Bla i varetransaksjoner"
          offset={offset}
          total={data?.inventoryTransactionCount ?? 0}
          pageSize={PAGE_SIZE}
          onOffset={setOffset}
        />
      </section>
    </div>
  );
};

export default Inventory;
