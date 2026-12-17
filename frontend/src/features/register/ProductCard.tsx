import clsx from "clsx";
import React, { MouseEventHandler } from "react";

import { AllProductsQuery } from "../../types";
import styles from "./ProductCard.module.css";

type ProductCardProps = {
  product: AllProductsQuery["allProducts"][number];
  onProduct: MouseEventHandler;
  active: boolean;
  amount: number;
};

export const ProductCard = ({ product, onProduct, amount, active = false }: ProductCardProps): React.JSX.Element => {
  const classes = clsx(styles.product, { [styles.active]: active, [styles.notForSale]: !product.active });
  return (
    <button className={classes} type="button" aria-pressed={active} onClick={onProduct} title={product.name}>
      <span className={styles.amount}>{amount}</span>
      <span className={styles.text}>
        <span className={styles.productText}>{product.name}</span>
        {!product.active && <small>Inaktiv</small>}
      </span>
    </button>
  );
};
