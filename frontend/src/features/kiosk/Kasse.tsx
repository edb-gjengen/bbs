import clsx from "clsx";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { StockWarning } from "../../components/StockWarning";
import { Toast } from "../../components/Toast";
import { formatCurrency } from "../../utils/currency";
import styles from "./Kasse.module.css";
import { NewPerson } from "./NewPersonDialog";
import { PersonPicker } from "./PersonPicker";
import { ProductTile } from "./ProductTile";
import { QUICK_AMOUNTS } from "./deposit";
import { cashSuggestions } from "./payment";
import { vippsLogo } from "./paymentLogos";
import { EXTERNAL, fullName, useKasse } from "./useKasse";

const kr = (value: number) => `${formatCurrency(value)} kr`;

type ScreenDetails = { screens: { availLeft: number; availTop: number }[]; currentScreen: unknown };
type WindowWithScreens = Window & { getScreenDetails?: () => Promise<ScreenDetails> };

/** Opens the customer display, on another monitor when the browser can tell where that is. */
const openCustomerDisplay = async () => {
  let placement = "";
  const getScreenDetails = (window as WindowWithScreens).getScreenDetails;
  if (getScreenDetails) {
    try {
      const details = await getScreenDetails.call(window);
      const other = details.screens.find((screen) => screen !== details.currentScreen);
      if (other) placement = `,left=${other.availLeft},top=${other.availTop}`;
    } catch {
      // Permission refused: open it here, to be dragged over
    }
  }
  window.open("/customer-display", "bbs-kundeskjerm", `popup,width=800,height=400${placement}`);
};

const NUMPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

type PayButtonProps = {
  method: "KONTANT" | "VIPPS";
  onClick: () => void;
  disabled?: boolean;
  /** The main buttons at the bottom of the receipt, rather than a row of choices. */
  big?: boolean;
  /** As a choice between the two: whether this one is chosen. */
  pressed?: boolean;
};

/** Cash in green with a coin, Vipps in its orange with its logo: unlike any other button in the kasse. */
const PayButton = ({ method, onClick, disabled, big, pressed }: PayButtonProps) => (
  <button
    type="button"
    className={clsx(styles.pay, method === "KONTANT" ? styles.cash : styles.vipps, big && styles.payBig)}
    onClick={onClick}
    disabled={disabled}
    aria-pressed={pressed}
  >
    {method === "KONTANT" ? (
      <span className={styles.payIcon} aria-hidden="true">
        🪙
      </span>
    ) : (
      vippsLogo && <img className={styles.payLogo} src={vippsLogo} alt="" />
    )}
    <span>{method === "KONTANT" ? "Kontant" : "Vipps"}</span>
  </button>
);

type VippsToProps = {
  recipients: { id: string; firstName: string; lastName: string }[];
  chosen: string;
  onChoose: (id: string) => void;
};

/** Whose Vipps got the money: one tap, from those set up in the Django admin. Nothing is chosen to begin with. */
const VippsTo = ({ recipients, chosen, onChoose }: VippsToProps) =>
  recipients.length ? (
    <>
      <p className={styles.muted}>Hvem fikk pengene på Vipps?</p>
      <div className={styles.cashOptions}>
        {recipients.map((person) => (
          <button
            type="button"
            key={person.id}
            className={clsx({ [styles.activeTab]: chosen === person.id })}
            aria-pressed={chosen === person.id}
            onClick={() => onChoose(person.id)}
          >
            {fullName(person)}
          </button>
        ))}
      </div>
    </>
  ) : (
    <p className={styles.warning}>
      Ingen er satt opp til å ta imot Vipps. Kryss av for «Vipps recipient» på personen i Django-admin.
    </p>
  );

const Kasse = (): React.JSX.Element => {
  const kasse = useKasse();
  const { tab, buyer, isExternal } = kasse;
  const [picking, setPicking] = useState(false);

  // Window rules on the kasse computer can match this title
  useEffect(() => {
    document.title = "BBS kasse";
  }, []);

  if (kasse.loading) return <div className={styles.loading}>Laster kassen …</div>;

  /** Who's buying or depositing: chosen by card, or by hand with Ekstern or the person picker. */
  const buyerBox = (
    <div className={styles.buyer}>
      {buyer || isExternal ? (
        <div className={styles.buyerChosen}>
          <div className={styles.buyerName}>
            <strong>{buyer ? fullName(buyer) : "Ekstern"}</strong>
            {buyer && <span>Saldo {kr(kasse.balance)}</span>}
            {isExternal && <span className={styles.muted}>Eksterne priser</span>}
          </div>
          <button type="button" className={styles.clear} onClick={kasse.clearUser} aria-label="Fjern kunden">
            ×
          </button>
        </div>
      ) : (
        <>
          <span className={styles.muted}>{tab === "sale" ? "Skann kortet til kunden" : "Skann kortet"}</span>
          <div className={styles.buyerButtons}>
            {tab === "sale" && (
              <button type="button" onClick={() => kasse.chooseUser(EXTERNAL)}>
                Ekstern
              </button>
            )}
            <button type="button" onClick={() => setPicking(true)}>
              Velg person
            </button>
          </div>
        </>
      )}
    </div>
  );

  const products = (
    <section className={styles.middle} aria-label="Varer">
      <div className={clsx(styles.scroll, styles.productGrid)}>
        {kasse.products.map((product) => (
          <ProductTile
            key={product.id}
            name={product.name}
            imageUrl={product.imageUrl}
            country={product.country}
            active={product.active}
            price={kr(Number(isExternal ? product.salePriceExt : product.salePriceInt))}
            count={kasse.order.find((line) => line.productId === product.id)?.amount ?? 0}
            onTap={() => kasse.addProduct(product.id)}
          />
        ))}
      </div>
      <button type="button" className={styles.more} onClick={() => kasse.setShowAllProducts(!kasse.showAllProducts)}>
        {kasse.showAllProducts ? "Skjul inaktive varer" : "Vis alle varer"}
      </button>
    </section>
  );

  const receipt = (
    <section className={styles.side} aria-label="Handel">
      {buyerBox}
      <ul className={clsx(styles.scroll, styles.lines)}>
        {kasse.lines.length === 0 && <li className={styles.muted}>Skann eller trykk på varer</li>}
        {kasse.lines.map(({ product, amount, bonger, sum, bongSum }) => (
          <li key={product.id} className={styles.line}>
            <span className={styles.lineName}>
              {amount} × {product.name}
            </span>
            <span className={styles.lineSum}>{kr(sum)}</span>
            {bonger > 0 && (
              <>
                <span className={clsx(styles.bongNote, styles.bongLabel)}>
                  {bonger === 1 ? "1 bong" : `${bonger} bonger`}
                  <button
                    type="button"
                    className={styles.unbong}
                    aria-label={`Én bong mindre på ${product.name}`}
                    onClick={() => kasse.removeBong(product.id)}
                  >
                    ×
                  </button>
                </span>
                <span className={clsx(styles.lineSum, styles.bongNote)}>−{kr(bongSum)}</span>
              </>
            )}
            <span className={styles.lineButtons}>
              <button
                type="button"
                className={styles.bongButton}
                aria-label={`Betal én ${product.name} med bong`}
                onClick={() => kasse.addBong(product.id)}
                disabled={bonger >= amount}
              >
                Bong
              </button>
              <button
                type="button"
                aria-label={`Én mindre ${product.name}`}
                onClick={() => kasse.removeProduct(product.id)}
              >
                −
              </button>
              <button type="button" aria-label={`Én til ${product.name}`} onClick={() => kasse.addProduct(product.id)}>
                +
              </button>
            </span>
          </li>
        ))}
      </ul>
      {kasse.bongSum > 0 && (
        <div className={styles.bongTotal}>
          <span>Bonger ({kr(kasse.bongValue)} per)</span>
          <span>−{kr(kasse.bongSum)}</span>
        </div>
      )}
      <StockWarning short={kasse.short} />
      <div className={styles.totalRow}>
        <span>{kasse.bongSum > 0 ? "Å betale" : "Totalt"}</span>
        <span className={styles.total}>{kr(kasse.toPay)}</span>
      </div>
      {kasse.shortBy > 0 && (
        <div className={styles.warning}>
          Mangler {kr(kasse.shortBy)}.{" "}
          <button type="button" onClick={kasse.startTopUp}>
            Sett inn penger
          </button>
        </div>
      )}
      {buyer && kasse.toPay > 0 && (
        <div className={styles.payOther}>
          <span className={styles.muted}>Betal på stedet:</span>
          <PayButton method="KONTANT" onClick={() => kasse.checkout("KONTANT")} disabled={kasse.buying} />
          <PayButton method="VIPPS" onClick={() => kasse.checkout("VIPPS")} disabled={kasse.buying} />
        </div>
      )}
      <div className={styles.actions}>
        <button type="button" onClick={kasse.resetSale}>
          Tøm
        </button>
        {kasse.lines.length > 0 && kasse.toPay === 0 ? (
          <button
            type="button"
            className={clsx("primary", styles.big)}
            onClick={() => kasse.checkout(buyer ? "SALDO" : "KONTANT")}
            disabled={kasse.buying}
          >
            Fullfør
          </button>
        ) : isExternal ? (
          <>
            <PayButton method="KONTANT" big onClick={() => kasse.checkout("KONTANT")} disabled={kasse.buying} />
            <PayButton method="VIPPS" big onClick={() => kasse.checkout("VIPPS")} disabled={kasse.buying} />
          </>
        ) : (
          <button
            type="button"
            className={clsx("primary", styles.big)}
            onClick={() => kasse.checkout("SALDO")}
            disabled={kasse.buying}
          >
            Kjøp
          </button>
        )}
      </div>
    </section>
  );

  const numpad = (
    <section className={clsx(styles.middle, styles.numpadArea)} aria-label="Beløp">
      <div className={styles.amount} aria-live="polite">
        {kasse.amount ? kr(kasse.depositAmount) : <span className={styles.muted}>0 kr</span>}
      </div>
      <div className={styles.quick}>
        {QUICK_AMOUNTS.map((value) => (
          <button
            type="button"
            key={value}
            onClick={() => kasse.setAmount(String(value))}
            disabled={!!buyer && value > kasse.room}
          >
            {value}
          </button>
        ))}
      </div>
      <div className={styles.numpad}>
        {NUMPAD.map((digit) => (
          <button type="button" key={digit} onClick={() => kasse.typeDigit(digit)}>
            {digit}
          </button>
        ))}
        <button type="button" onClick={() => kasse.setAmount("")} aria-label="Nullstill">
          C
        </button>
        <button type="button" onClick={() => kasse.typeDigit("0")}>
          0
        </button>
        <button type="button" onClick={kasse.eraseDigit} aria-label="Slett siste siffer">
          ⌫
        </button>
      </div>
    </section>
  );

  const depositSide = (
    <section className={styles.side} aria-label="Innskudd">
      {buyerBox}
      <div className={clsx(styles.scroll, styles.depositInfo)}>
        {buyer && (
          <>
            <p>
              Ny saldo blir <strong>{kr(kasse.balance + kasse.depositAmount)}</strong>
            </p>
            <p className={styles.muted}>Kan sette inn opptil {kr(kasse.room)}.</p>
          </>
        )}
        {kasse.returnToSale && <p className={styles.muted}>Handelen venter, og fortsetter etter innskuddet.</p>}
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={() => kasse.switchTab("sale")}>
          Tilbake
        </button>
        <button
          type="button"
          className={clsx("primary", styles.big)}
          onClick={kasse.requestDeposit}
          disabled={!kasse.depositOk || kasse.depositing}
        >
          Sett inn
        </button>
      </div>
    </section>
  );

  return (
    <div className={styles.kasse}>
      <header className={styles.topBar}>
        <span className={styles.brand}>BBS</span>
        <nav className={styles.tabs} aria-label="Kassemodus">
          <button
            type="button"
            className={clsx(styles.tab, { [styles.activeTab]: tab === "sale" })}
            aria-pressed={tab === "sale"}
            onClick={() => kasse.switchTab("sale")}
          >
            Salg
          </button>
          <button
            type="button"
            className={clsx(styles.tab, { [styles.activeTab]: tab === "deposit" })}
            aria-pressed={tab === "deposit"}
            onClick={() => kasse.switchTab("deposit")}
          >
            Innskudd
          </button>
        </nav>
        <button type="button" className={styles.small} onClick={openCustomerDisplay}>
          Kundeskjerm
        </button>
        <Link to="/" className={styles.exit}>
          Avslutt
        </Link>
      </header>
      <main className={styles.main}>
        {tab === "sale" ? products : numpad}
        {tab === "sale" ? receipt : depositSide}
      </main>

      {kasse.lacking !== null && buyer && (
        <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="lacking-title">
          <div className={styles.dialog}>
            <h2 id="lacking-title">Ikke nok penger</h2>
            <p>
              {fullName(buyer)} har {kr(kasse.balance)} og mangler <strong>{kr(kasse.lacking)}</strong> for denne
              handelen.
            </p>
            <div className={styles.payOther}>
              <span className={styles.muted}>Eller betal hele handelen på stedet:</span>
              <PayButton method="KONTANT" onClick={() => kasse.checkout("KONTANT")} />
              <PayButton method="VIPPS" onClick={() => kasse.checkout("VIPPS")} />
            </div>
            <div className={styles.actions}>
              <button type="button" onClick={kasse.dismissLacking}>
                Avbryt
              </button>
              <button type="button" className={clsx("primary", styles.big)} onClick={kasse.startTopUp}>
                Sett inn penger
              </button>
            </div>
          </div>
        </div>
      )}

      {kasse.paying && (
        <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="pay-title">
          <div className={styles.dialog}>
            <h2 id="pay-title">
              {kasse.paying === "KONTANT" ? "Kontant" : "Vipps"}: {kr(kasse.toPay)}
            </h2>
            {kasse.paying === "KONTANT" ? (
              <>
                <p className={styles.muted}>Hvor mye fikk du? Trykk for å se hva kunden skal ha tilbake.</p>
                <div className={styles.cashOptions}>
                  {cashSuggestions(kasse.toPay).map((value) => (
                    <button
                      type="button"
                      key={value}
                      className={clsx({ [styles.activeTab]: kasse.received === value })}
                      aria-pressed={kasse.received === value}
                      onClick={() => kasse.setReceived(value)}
                    >
                      {value === kasse.toPay ? "Nøyaktig" : kr(value)}
                    </button>
                  ))}
                </div>
                {kasse.received !== null && (
                  <p className={styles.change}>
                    Tilbake: <strong>{kr(kasse.received - kasse.toPay)}</strong>
                  </p>
                )}
              </>
            ) : (
              <>
                <p>
                  Be kunden betale <strong>{kr(kasse.toPay)}</strong> med Vipps. Trykk Mottatt når du har sett at
                  betalingen har kommet.
                </p>
                <VippsTo recipients={kasse.vippsRecipients} chosen={kasse.vippsTo} onChoose={kasse.setVippsTo} />
              </>
            )}
            <div className={styles.actions}>
              <button type="button" onClick={kasse.cancelPayment}>
                Avbryt
              </button>
              <button
                type="button"
                className={clsx("primary", styles.big)}
                onClick={kasse.confirmPayment}
                disabled={kasse.buying || (kasse.paying === "VIPPS" && !kasse.vippsTo)}
              >
                Mottatt
              </button>
            </div>
          </div>
        </div>
      )}

      {kasse.confirmingDeposit && buyer && (
        <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="deposit-title">
          <div className={styles.dialog}>
            <h2 id="deposit-title">Sett inn {kr(kasse.depositAmount)}?</h2>
            <p>
              På <strong>{fullName(buyer)}</strong>. Saldoen blir {kr(kasse.balance + kasse.depositAmount)}.
            </p>
            <p className={styles.muted}>Hvordan ble det betalt? Sjekk at beløpet er betalt.</p>
            <div className={styles.depositMethods}>
              {(["KONTANT", "VIPPS"] as const).map((method) => (
                <PayButton
                  key={method}
                  method={method}
                  pressed={kasse.depositMethod === method}
                  onClick={() => kasse.chooseDepositMethod(method)}
                />
              ))}
            </div>
            {kasse.depositMethod === "VIPPS" && (
              <VippsTo recipients={kasse.vippsRecipients} chosen={kasse.vippsTo} onChoose={kasse.setVippsTo} />
            )}
            <div className={styles.actions}>
              <button type="button" onClick={kasse.cancelDeposit}>
                Avbryt
              </button>
              <button
                type="button"
                className={clsx("primary", styles.big)}
                onClick={kasse.deposit}
                disabled={!kasse.depositMethod || (kasse.depositMethod === "VIPPS" && !kasse.vippsTo)}
              >
                Bekreft
              </button>
            </div>
          </div>
        </div>
      )}

      {picking && (
        <PersonPicker
          users={kasse.users}
          showAll={kasse.showAllUsers}
          onShowAll={kasse.setShowAllUsers}
          onPick={(userId) => {
            kasse.chooseUser(userId);
            setPicking(false);
          }}
          onNew={() => kasse.setAddingPerson(true)}
          onClose={() => setPicking(false)}
        />
      )}

      {kasse.addingPerson && (
        <NewPerson
          people={kasse.everyone}
          onDone={(user) => {
            kasse.chooseUser(user.id);
            kasse.setAddingPerson(false);
            setPicking(false);
          }}
          onClose={() => kasse.setAddingPerson(false)}
        />
      )}

      <Toast placement="top" />
    </div>
  );
};

export default Kasse;
