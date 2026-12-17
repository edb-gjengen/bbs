import { useMutation, useQuery } from "@apollo/client/react";
import clsx from "clsx";
import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { DecimalInput } from "../../components/DecimalInput";
import { GQLError } from "../../components/GQLError";
import { LogoutButton } from "../../components/LogoutButton";
import { useToast } from "../../hooks/useToast";
import {
  CreateInventoryTransactionDocument,
  InventoryProductsDocument,
  LastPurchaseDocument,
  ViewerDocument,
} from "../../types";
import type { LastPurchaseQuery } from "../../types";
import { djangoUrl } from "../../utils/api";
import { formatCurrency } from "../../utils/currency";
import { formatDate } from "../../utils/time";
import { isoDate } from "../stats/period";
import { fullName } from "../users/directory";
import styles from "./Inventory.module.css";
import { COMMON_PACK_SIZES, comparePrice, perPack, purchaseFromPacks, unitPriceForApi } from "./purchase";

const LOGIN_URL = djangoUrl("/accounts/login/?next=/inventory/add");

const kr = (value: number) => `${formatCurrency(value)} kr`;

type LastPurchase = NonNullable<LastPurchaseQuery["lastPurchase"]>;

/** What the product cost last time, per unit and per pack, to check a new price against. */
const LastPrice = ({ last, packSize }: { last: LastPurchase; packSize: number }) => {
  const unitPrice = Number(last.unitPrice);
  // In the packs being bought now, or else the ones it came in then
  const size = packSize > 1 ? packSize : last.packSize;
  return (
    <p className={styles.lastPrice}>
      Forrige pris: <strong>{kr(unitPrice)} per stk</strong>
      {size > 1 && (
        <>
          {" "}
          · <strong>{`${kr(unitPrice * size)} ${perPack(size)}`}</strong>
        </>
      )}{" "}
      ({last.amount} stk, {formatDate(last.boughtOn)})
    </p>
  );
};

const InventoryAdd = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data, loading, error } = useQuery(InventoryProductsDocument);
  const { data: viewerData } = useQuery(ViewerDocument);
  const viewer = viewerData?.viewer;
  const [createInventoryTransaction, { loading: saving }] = useMutation(CreateInventoryTransactionDocument);
  const [params] = useSearchParams();
  /** Chosen already when coming from a product that was just created. */
  const [productId, setProductId] = useState(params.get("product") ?? "");
  const [amount, setAmount] = useState("");
  const [packPrice, setPackPrice] = useState("");
  /** Null until it's chosen: then it's the size of the last purchase's packs. */
  const [chosenPackSize, setChosenPackSize] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  /** Empty for the one who is logged in. */
  const [boughtById, setBoughtById] = useState("");
  /** Null until it's chosen: then it's today, also if the page has been open since yesterday. */
  const [chosenDate, setChosenDate] = useState<string | null>(null);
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
  };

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

  return (
    <div>
      <h2>Registrer varetransaksjon</h2>
      {viewer?.isAuthenticated && (
        <div className={styles.viewer}>
          <span>
            Du er logget inn som <strong>{viewer.username}</strong>.
          </span>
          <LogoutButton next="/inventory/add" />
        </div>
      )}
      {viewer && !viewer.isAuthenticated && (
        <p>
          Du må være innlogget for å registrere varer. <a href={LOGIN_URL}>Logg inn</a>.
        </p>
      )}
      <form className={styles.form} onSubmit={onSubmit}>
        <label>
          Vare
          <select required value={productId} onChange={(event) => chooseProduct(event.target.value)}>
            <option value="">Velg vare</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} ({product.inventoryAmount} på lager{product.active ? "" : ", inaktiv"})
              </option>
            ))}
          </select>
        </label>
        {!productId && (
          <p>
            Finnes ikke varen ennå? <Link to="/inventory/new">Opprett den</Link>.
          </p>
        )}
        {last && <LastPrice last={last} packSize={Number(packSize)} />}
        {productId && !last && !lastLoading && <p className={styles.lastPrice}>Ingen tidligere pris på denne varen.</p>}
        <div className={styles.field}>
          <label htmlFor="pack-size">Enheter per pakke</label>
          <div className={styles.packSizes}>
            <input
              id="pack-size"
              required
              type="number"
              min="1"
              step="1"
              value={packSize}
              onBeforeInput={wholeNumbersOnly}
              onChange={(event) => setChosenPackSize(event.target.value)}
            />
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
          <div className={clsx(styles.check, { [styles.suspicious]: comparison?.suspicious })} role="status">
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
            <option value="">{viewer?.isAuthenticated ? `Meg (${viewer.username})` : "Den som er innlogget"}</option>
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
            required
            type="date"
            max={today}
            value={chosenDate ?? today}
            onChange={(event) => setChosenDate(event.target.value)}
          />
        </label>
        <label>
          Kommentar
          <textarea value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
        <div className={styles.summary}>
          <button type="submit" className="primary" disabled={saving || !products.length}>
            {saving ? "Lagrer..." : "Registrer"}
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
