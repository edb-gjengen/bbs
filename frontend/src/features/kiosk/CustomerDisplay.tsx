import React, { useEffect } from "react";

import styles from "./CustomerDisplay.module.css";
import type { DisplayState } from "./display";
import { useDisplayState } from "./useDisplayChannel";
import { formatCurrency } from "../../utils/currency";

const kr = (value: number) => `${formatCurrency(value)} kr`;
// The last lines of a long order; earlier ones are summed up in a note
const MAX_LINES = 5;

const Idle = () => (
  <div className={styles.idle}>
    <div className={styles.brand}>BBS</div>
    <div className={styles.subtitle}>Biceps Bar System</div>
    <p className={styles.prompt}>Vennligst tæpp kortet ditt</p>
    <p className={styles.hint}>Har du ikke registrert et kort? Spør oss!</p>
  </div>
);

const Content = ({ state }: { state: DisplayState }) => {
  switch (state.kind) {
    case "idle":
      return <Idle />;

    case "sale": {
      const { buyer, lines, total } = state;
      const hidden = lines.length - MAX_LINES;
      const after = buyer?.balance != null ? buyer.balance - total : null;
      return (
        <div className={styles.sale}>
          <div className={styles.who}>
            {buyer ? (
              <>
                <p className={styles.hello}>Hei, {buyer.firstName}!</p>
                <p>Saldo {kr(buyer.balance ?? 0)}</p>
              </>
            ) : (
              <p className={styles.hello}>{state.external ? "Ekstern" : "Velkommen!"}</p>
            )}
          </div>
          <div className={styles.receipt}>
            <ul className={styles.lines}>
              {hidden > 0 && <li className={styles.muted}>+ {hidden} til</li>}
              {lines.slice(-MAX_LINES).map((line) => (
                <li key={line.name}>
                  <span>
                    {line.amount} × {line.name}
                  </span>
                  <span>{kr(line.sum)}</span>
                </li>
              ))}
            </ul>
            <div className={styles.total}>
              <span>Totalt</span>
              <span>{kr(total)}</span>
            </div>
            {after !== null && lines.length > 0 && (
              <p className={after < 0 ? styles.short : styles.muted}>
                {after < 0 ? `Mangler ${kr(-after)}` : `Saldo etterpå ${kr(after)}`}
              </p>
            )}
          </div>
        </div>
      );
    }

    case "deposit": {
      const { buyer, amount } = state;
      return (
        <div className={styles.message}>
          <p>Innskudd til {buyer?.fullName}</p>
          <p className={styles.big}>{kr(amount)}</p>
          {buyer?.balance != null && <p className={styles.muted}>Saldo blir {kr(buyer.balance + amount)}</p>}
        </div>
      );
    }

    case "sold":
      return (
        <div className={styles.message}>
          <p className={styles.big}>{state.buyer ? `Takk, ${state.buyer.firstName}!` : "Takk!"}</p>
          <p>{state.buyer?.balance != null ? `Ny saldo ${kr(state.buyer.balance)}` : `Totalt ${kr(state.total)}`}</p>
        </div>
      );

    case "deposited":
      return (
        <div className={styles.message}>
          <p className={styles.big}>{kr(state.amount)} satt inn</p>
          {state.buyer.balance != null && <p>Ny saldo {kr(state.buyer.balance)}</p>}
        </div>
      );
  }
};

/** The screen facing the customer (designed for 800×400). It only shows what the kasse window sends. */
const CustomerDisplay = (): React.JSX.Element => {
  const state = useDisplayState();

  useEffect(() => {
    document.title = "BBS kundeskjerm";
  }, []);

  // A click (when setting up) makes it fullscreen; F11 works too
  const goFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <div className={styles.display} onClick={goFullscreen}>
      <Content state={state} />
    </div>
  );
};

export default CustomerDisplay;
