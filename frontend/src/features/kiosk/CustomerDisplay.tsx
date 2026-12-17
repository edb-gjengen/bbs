import React, { useEffect } from "react";

import { formatCurrency } from "../../utils/currency";
import styles from "./CustomerDisplay.module.css";
import type { DisplayState, PaidWith } from "./display";
import { useDisplayState } from "./useDisplayChannel";

const kr = (value: number) => `${formatCurrency(value)} kr`;
// The last lines of a long order; earlier ones are summed up in a note
const MAX_LINES = 5;

const bongerText = (count: number) => (count === 1 ? "1 bong" : `${count} bonger`);

const PAID_WITH: Record<PaidWith, (total: number) => string> = {
  SALDO: (total) => `Betalt ${kr(total)}`,
  KONTANT: (total) => `Betalt ${kr(total)} kontant`,
  VIPPS: (total) => `Betalt ${kr(total)} med Vipps`,
  BONG: () => "Betalt med bong",
};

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
      const { buyer, lines, bongSum, toPay } = state;
      const hidden = lines.length - MAX_LINES;
      const after = buyer?.balance != null ? buyer.balance - toPay : null;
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
                    {line.bonger > 0 && <span className={styles.muted}> · {bongerText(line.bonger)}</span>}
                  </span>
                  <span>{kr(line.sum)}</span>
                </li>
              ))}
            </ul>
            {bongSum > 0 && (
              <p className={styles.bongRow}>
                <span>Bonger</span>
                <span>−{kr(bongSum)}</span>
              </p>
            )}
            <div className={styles.total}>
              <span>{bongSum > 0 ? "Å betale" : "Totalt"}</span>
              <span>{kr(toPay)}</span>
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

    case "pay": {
      const { method, amount, received, vippsTo } = state;
      const change = received !== null ? received - amount : null;
      return (
        <div className={styles.message}>
          <p>{method === "VIPPS" ? "Betal med Vipps" : "Å betale"}</p>
          <p className={styles.big}>{kr(amount)}</p>
          {method === "VIPPS" && vippsTo && (
            <p>
              til <strong>{vippsTo}</strong>
            </p>
          )}
          {received !== null && change !== null && change >= 0 && (
            <p>
              Mottatt {kr(received)} · <strong>Tilbake {kr(change)}</strong>
            </p>
          )}
        </div>
      );
    }

    case "deposit": {
      const { buyer, amount, vippsTo } = state;
      return (
        <div className={styles.message}>
          <p>Innskudd til {buyer?.fullName}</p>
          <p className={styles.big}>{kr(amount)}</p>
          {vippsTo && (
            <p>
              Vipps til <strong>{vippsTo}</strong>
            </p>
          )}
          {buyer?.balance != null && <p className={styles.muted}>Saldo blir {kr(buyer.balance + amount)}</p>}
        </div>
      );
    }

    case "sold": {
      const { buyer, paidWith, change, total } = state;
      return (
        <div className={styles.message}>
          <p className={styles.big}>{buyer ? `Takk, ${buyer.firstName}!` : "Takk!"}</p>
          {paidWith === "SALDO" && buyer?.balance != null ? (
            <p>Ny saldo {kr(buyer.balance)}</p>
          ) : (
            <p>{PAID_WITH[paidWith](total)}</p>
          )}
          {change !== null && change > 0 && (
            <p>
              <strong>Tilbake {kr(change)}</strong>
            </p>
          )}
        </div>
      );
    }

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
