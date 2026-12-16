import { useQuery } from "@apollo/client/react";
import React, { useEffect, useState } from "react";

import { MenuDocument } from "../../types";
import type { MenuQuery } from "../../types";
import styles from "./Menu.module.css";
import { ProductTypeIcon } from "./ProductTypeIcon";
import { formatAlcohol, formatPrice, formatVolume, menuLayout, nameScale, sortMenu, splitColumns } from "./menu";

/** How often an open menu looks for new prices and sold-out products. */
const REFRESH_MS = 60_000;

type Product = MenuQuery["allProducts"][number];

const Column = ({ products, nameChars }: { products: Product[]; nameChars: number }) => (
  <table className={styles.column}>
    <thead>
      <tr>
        <th className={styles.name} aria-label="Navn" />
        <th className={styles.volume}>Vol.</th>
        <th className={styles.alcohol}>Alk.</th>
        <th className={styles.price}>Kr</th>
      </tr>
    </thead>
    <tbody>
      {products.map((product) => (
        <tr key={product.id}>
          <td>
            <div className={styles.product}>
              <span className={styles.flag} title={product.country?.name}>
                {product.country?.flag}
              </span>
              <span className={styles.icon}>
                {product.productType && <ProductTypeIcon type={product.productType} />}
              </span>
              <span className={styles.label} style={{ fontSize: `${nameScale(product.name, nameChars)}em` }}>
                {product.name}
              </span>
            </div>
          </td>
          <td className={styles.volume}>{formatVolume(product.volumeLiter)}</td>
          <td className={styles.alcohol}>{formatAlcohol(product.alcoholPercent)}</td>
          <td className={styles.price}>{formatPrice(product.salePriceExt)}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

/** The size of an element, followed as it changes. */
const useSize = () => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, size] as const;
};

/** The menu for a screen on the wall: everything for sale, at external prices. It needs no login and no kasse. */
const Menu = (): React.JSX.Element => {
  const { data, previousData, error } = useQuery(MenuDocument, { pollInterval: REFRESH_MS });
  const [list, { width, height }] = useSize();

  useEffect(() => {
    document.title = "BBS meny";
  }, []);

  // When the network is down, the last menu is better than an error on the wall
  const products = sortMenu((data ?? previousData)?.allProducts ?? []);
  const loaded = !!(data ?? previousData);
  const layout = menuLayout(products.length, width, height);

  // A click (when setting up) makes it fullscreen; F11 works too
  const goFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <main className={styles.menu} onClick={goFullscreen}>
      <h1 className={styles.title}>Meny</h1>
      <div ref={list} className={styles.list} style={{ fontSize: `${layout.fontSize}px` }}>
        {width > 0 &&
          splitColumns(products, layout.rows).map((column) => (
            <Column key={column[0].id} products={column} nameChars={layout.nameChars} />
          ))}
        {loaded && products.length === 0 && <p className={styles.notice}>Ingenting i salg akkurat nå.</p>}
        {!loaded && error && <p className={styles.notice}>Får ikke hentet menyen. Prøver igjen …</p>}
      </div>
    </main>
  );
};

export default Menu;
