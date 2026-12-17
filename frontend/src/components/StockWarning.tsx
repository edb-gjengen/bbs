import React from "react";

import styles from "./StockWarning.module.css";

type StockWarningProps = { short: { name: string; left: number }[] };

/** Says that the order has more than there is in stock. Only a warning: the stock may not be up to date. */
export const StockWarning = ({ short }: StockWarningProps): React.JSX.Element => (
  // Always there, so that screen readers notice when there is something in it
  <div role="status">
    {short.length > 0 && (
      <p className={styles.warning}>
        <strong>Ikke nok på lager:</strong>{" "}
        {short.map(({ name, left }) => `${name} (${left ? `${left} igjen` : "tomt"})`).join(", ")}. Kjøpet kan fullføres
        likevel.
      </p>
    )}
  </div>
);
