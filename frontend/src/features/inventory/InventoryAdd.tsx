import { useMutation, useQuery } from "@apollo/client/react";
import clsx from "clsx";
import React, { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { DecimalInput } from "../../components/DecimalInput";
import { GQLError } from "../../components/GQLError";
import form from "../../components/ScanForm.module.css";
import { useToast } from "../../hooks/useToast";
import { useScan, useScanner } from "../../scanner/ScannerContext";
import { normalizeScan, withoutScan } from "../../scanner/normalize";
import { CreateInventoryTransactionDocument, InventoryProductsDocument, LastPurchaseDocument } from "../../types";
import type { LastPurchaseQuery } from "../../types";
import { formatCurrency } from "../../utils/currency";
import { formatDate } from "../../utils/time";
import { isoDate } from "../stats/period";
import { fullName } from "../users/directory";
import styles from "./Inventory.module.css";
import { nameWithSize } from "./productSize";
import { COMMON_PACK_SIZES, comparePrice, perPack, purchaseFromPacks, unitPriceForApi } from "./purchase";

const kr = (value: number) => `${formatCurrency(value)} kr`;

type LastPurchase = NonNullable<LastPurchaseQuery["lastPurchase"]>;

/** What the product cost last time, per unit and per pack, to check a new price against. */
const LastPrice = ({ last, packSize }: { last: LastPurchase; packSize: number }) => {
  const unitPrice = Number(last.unitPrice);
  // In the packs being bought now, or else the ones it came in then
  const size = packSize > 1 ? packSize : last.packSize;
  return (
    <span>
      Forrige pris: <strong>{kr(unitPrice)} per stk</strong>
      {size > 1 && (
        <>
          {" "}
          · <strong>{`${kr(unitPrice * size)} ${perPack(size)}`}</strong>
        </>
      )}{" "}
      ({last.amount} stk, {formatDate(last.boughtOn)})
    </span>
  );
};

const InventoryAdd = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data, loading, error } = useQuery(InventoryProductsDocument);
  const [createInventoryTransaction, { loading: saving }] = useMutation(CreateInventoryTransactionDocument);
  const [params] = useSearchParams();
  /** Chosen already when coming from a product that was just created. */
  const [productId, setProductId] = useState(params.get("product") ?? "");
  const [amount, setAmount] = useState("");
  const [packPrice, setPackPrice] = useState("");
  /** Null until it's chosen: then it's the size of the last purchase's packs. */
  const [chosenPackSize, setChosenPackSize] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  /** Empty for the one registering it. */
  const [boughtById, setBoughtById] = useState("");
  /**
   * There is no login, so whoever registers it chooses themselves. Null until chosen: until then it is whoever
   * bought it, since it's usually the same person.
   */
  const [chosenRegisteredById, setChosenRegisteredById] = useState<string | null>(null);
  const registeredById = chosenRegisteredById ?? boughtById;
  /** Null until it's chosen: then it's today, also if the page has been open since yesterday. */
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  /** A scanned barcode that no product has, to offer creating one with it. */
  const [unknownBarcode, setUnknownBarcode] = useState("");
  const amountInput = useRef<HTMLInputElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  /** The date before the field had focus: a reader typing into it changes the date, and can't be taken out again. */
  const dateBeforeFocus = useRef<string | null>(null);
  const { config: scannerConfig } = useScanner();
  const canScan = scannerConfig.devices.barcode.driver !== "off";
  const today = isoDate(new Date());
  const products = data?.allProducts || [];
  const people = [...(data?.allUsers ?? [])].sort((a, b) => fullName(a).localeCompare(fullName(b), "nb"));
  // Always from the server, so a purchase registered a moment ago counts
  const { data: lastData, loading: lastLoading } = useQuery(LastPurchaseDocument, {
    variables: { productId },
    skip: !productId,
    fetchPolicy: "network-only",
  });
  const last = (productId && lastData?.lastPurchase) || null;

  const packSize = chosenPackSize ?? String(last?.packSize ?? 1);
  const inPacks = Number(packSize) > 1;
  const purchase = purchaseFromPacks(packSize, amount, packPrice);
  const comparison =
    purchase && purchase.units > 0 && last ? comparePrice(purchase.unitPrice, Number(last.unitPrice)) : null;

  const chooseProduct = (id: string) => {
    setProductId(id);
    setChosenPackSize(null);
    setUnknownBarcode("");
  };

  /** A barcode picks the product, as on the register. */
  useScan(({ code, role }) => {
    // If a field had focus, the reader typed the code into it too
    setAmount((value) => withoutScan(value, code));
    setPackPrice((value) => withoutScan(value, code));
    setComment((value) => withoutScan(value, code));
    setChosenPackSize((value) => (value === null ? null : withoutScan(value, code)));
    if (document.activeElement === dateInput.current) setChosenDate(dateBeforeFocus.current);
    if (role === "nfc") {
      showToast("Det var et kort. Skann varen med strekkodeleseren.", "danger");
      return;
    }
    const barcode = normalizeScan(code);
    const product = barcode ? products.find((each) => each.barcode === barcode) : undefined;
    if (!product) {
      setUnknownBarcode(barcode);
      showToast(`Fant ingen vare med strekkoden ${code}.`, "danger");
      return;
    }
    chooseProduct(product.id);
    // What comes next: how many
    amountInput.current?.focus();
  });

  /** Some browsers leave out a comma without saying so, which makes "1,5" into 15. */
  const wholeNumbersOnly = (event: React.InputEvent<HTMLInputElement>) => {
    if (!/[.,]/.test(event.data ?? "")) return;
    event.preventDefault();
    showToast("Her kan du bare skrive hele tall.", "danger");
  };

  if (loading && !data) return <div>Laster …</div>;
  if (error && !data) return <GQLError error={error} />;

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!purchase) return;
    try {
      const result = await createInventoryTransaction({
        variables: {
          data: {
            productId,
            amount: purchase.units,
            unitPrice: unitPriceForApi(purchase.unitPrice),
            packSize: Number(packSize),
            comment,
            registeredById,
            boughtById: boughtById || null,
            boughtOn: chosenDate,
          },
        },
      });
      const response = result.data?.createInventoryTransaction;
      if (response?.__typename === "CreateInventoryTransactionSuccess") {
        showToast(`Registrerte ${purchase.units} stk ${response.inventoryTransaction.product.name}.`);
        navigate("/inventory");
      } else if (response?.__typename === "FormErrors") {
        showToast(response.message, "danger");
      } else {
        showToast("Kunne ikke registrere varetransaksjonen.", "danger");
      }
    } catch (mutationError) {
      showToast(
        mutationError instanceof Error ? mutationError.message : "Kunne ikke registrere varetransaksjonen.",
        "danger",
      );
    }
  };

  /** Under the product: what it cost last time, or how to get a product that isn't there. */
  const productStatus = () => {
    if (unknownBarcode) {
      return (
        <>
          <span className={form.notice}>Ingen vare har strekkoden {unknownBarcode}.</span>
          <span>
            <Link to={`/inventory/new?barcode=${encodeURIComponent(unknownBarcode)}`}>Opprett den</Link>, eller koble
            strekkoden til en vare under <Link to="/barcodes">Strekkoder</Link>.
          </span>
        </>
      );
    }
    // Still registered, so that what was spent on it is in the report
    const uncounted = products.find((product) => product.id === productId)?.alwaysInStock && (
      <span>Varen er alltid på lager, så beholdningen endres ikke. Innkjøpet kommer med i rapporten.</span>
    );
    if (last)
      return (
        <>
          <LastPrice last={last} packSize={Number(packSize)} />
          {uncounted}
        </>
      );
    if (productId)
      return (
        <>
          {lastLoading ? null : "Ingen tidligere pris på denne varen."}
          {uncounted}
        </>
      );
    return (
      <span>
        Finnes ikke varen ennå? <Link to="/inventory/new">Opprett den</Link>.
      </span>
    );
  };

  return (
    <div className={form.page}>
      <h2>Registrer varetransaksjon</h2>
      <p className={form.intro}>
        Det dere har kjøpt inn, kommer på lager. Prisen sammenlignes med forrige gang varen ble kjøpt, så en skrivefeil
        synes før den lagres.
      </p>
      <form className={form.register} onSubmit={onSubmit}>
        <div className={form.wide}>
          <label>
            Vare
            <select
              required
              value={productId}
              onChange={(event) => chooseProduct(event.target.value)}
              aria-describedby="product-status"
            >
              <option value="">{canScan ? "Velg eller skann vare" : "Velg vare"}</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {nameWithSize(product)} ({product.alwaysInStock ? "alltid" : product.inventoryAmount} på lager
                  {product.active ? "" : ", inaktiv"})
                </option>
              ))}
            </select>
          </label>
          <div id="product-status" className={form.status} role="status">
            {productStatus()}
          </div>
        </div>
        <div className={clsx(form.wide, styles.field)}>
          {/* "Pakning: 1 stk" when they're bought one by one, as a shop writes it */}
          <label htmlFor="pack-size">Pakning</label>
          <div className={styles.packSizes}>
            <input
              id="pack-size"
              className={styles.packSize}
              required
              type="number"
              min="1"
              step="1"
              value={packSize}
              onBeforeInput={wholeNumbersOnly}
              onChange={(event) => setChosenPackSize(event.target.value)}
            />
            <span className={styles.unit}>stk</span>
            {COMMON_PACK_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                className={clsx({ [styles.chosen]: Number(packSize) === size })}
                aria-pressed={Number(packSize) === size}
                onClick={() => setChosenPackSize(String(size))}
              >
                {size === 1 ? "Enkeltvis" : `${size}-pk`}
              </button>
            ))}
          </div>
        </div>
        <label>
          {inPacks ? "Antall pakker" : "Antall"}
          <input
            ref={amountInput}
            required
            type="number"
            step="1"
            value={amount}
            onBeforeInput={wholeNumbersOnly}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <label>
          Innkjøpspris {perPack(Number(packSize))} (kr)
          <DecimalInput required value={packPrice} onChange={(event) => setPackPrice(event.target.value)} />
        </label>
        {purchase && (
          <div className={clsx(form.wide, styles.check, { [styles.suspicious]: comparison?.suspicious })} role="status">
            <p>
              <strong>
                {purchase.units} stk à {kr(purchase.unitPrice)}
              </strong>{" "}
              · totalt {kr(purchase.total)}
            </p>
            {comparison && (
              <p>
                {comparison.percent === 0
                  ? "Samme pris som sist."
                  : `${Math.abs(comparison.percent)} % ${comparison.percent > 0 ? "dyrere" : "billigere"} enn sist.`}
                {comparison.suspicious &&
                  ` Sjekk at prisen gjelder ${perPack(Number(packSize)).replace("per ", "én ")}.`}
              </p>
            )}
          </div>
        )}
        <label>
          Kjøpt av
          <select value={boughtById} onChange={(event) => setBoughtById(event.target.value)}>
            <option value="">Den som registrerer</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {fullName(person)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Registrert av
          <select required value={registeredById} onChange={(event) => setChosenRegisteredById(event.target.value)}>
            <option value="">Velg deg selv</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {fullName(person)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kjøpsdato
          <input
            ref={dateInput}
            className={styles.date}
            required
            type="date"
            max={today}
            value={chosenDate ?? today}
            onFocus={() => (dateBeforeFocus.current = chosenDate)}
            onChange={(event) => setChosenDate(event.target.value)}
          />
        </label>
        <label className={form.wide}>
          Kommentar (valgfritt)
          <textarea className={styles.comment} value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
        <div className={form.actions}>
          <button type="submit" className={`primary ${form.submit}`} disabled={saving || !products.length}>
            {saving ? "Lagrer …" : "Registrer"}
          </button>
          <Link className="tap-target" to="/inventory">
            Avbryt
          </Link>
        </div>
      </form>
      {!products.length && <p>Ingen varer å registrere.</p>}
    </div>
  );
};

export default InventoryAdd;
