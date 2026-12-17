import clsx from "clsx";
import React from "react";

import { hue, initials } from "../../utils/initials";
import styles from "./ProductTile.module.css";

type ProductTileProps = {
  name: string;
  price: string;
  imageUrl?: string | null;
  /** Where it comes from: shown as a flag on the photo. */
  country?: { name: string; flag: string } | null;
  /** Whether it's for sale. */
  active: boolean;
  /** How many are in the order. */
  count: number;
  onTap: () => void;
};

export const ProductTile = ({
  name,
  price,
  imageUrl,
  country,
  active,
  count,
  onTap,
}: ProductTileProps): React.JSX.Element => (
  <button
    type="button"
    className={clsx(styles.tile, { [styles.inOrder]: count > 0, [styles.notForSale]: !active })}
    onClick={onTap}
    title={name}
  >
    {imageUrl ? (
      <img className={styles.photo} src={imageUrl} alt="" loading="lazy" draggable={false} />
    ) : (
      <span className={styles.photo} style={{ "--hue": hue(name) } as React.CSSProperties} aria-hidden="true">
        {initials(name)}
      </span>
    )}
    {country && (
      <span className={styles.flag} title={country.name}>
        {country.flag}
      </span>
    )}
    <span className={styles.name}>{name}</span>
    <span className={styles.price}>
      {price}
      {!active && <span className={styles.inactive}>Inaktiv</span>}
    </span>
    {count > 0 && <span className={styles.count}>{count}</span>}
  </button>
);
