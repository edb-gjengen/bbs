import { useMutation, useQuery } from "@apollo/client/react";
import clsx from "clsx";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import styles from "./Barcodes.module.css";
import { GQLError } from "../../components/GQLError";
import { SortHeader } from "../../components/SortHeader";
import { StaffOnly } from "../../components/StaffOnly";
import { useSort } from "../../hooks/useSort";
import type { SortColumns } from "../../hooks/useSort";
import { useToast } from "../../hooks/useToast";
import { useScan, useScanner } from "../../scanner/ScannerContext";
import { normalizeScan } from "../../scanner/normalize";
import { BarcodesPageDocument, SetProductBarcodeDocument } from "../../types";
import type { BarcodesPageQuery } from "../../types";
import { djangoUrl } from "../../utils/api";

const sortColumns: SortColumns<BarcodesPageQuery["allProducts"][number]> = {
  name: (product) => product.name,
  barcode: (product) => product.barcode,
};

const Barcodes = (): React.JSX.Element => {
  const { sort, sorted } = useSort(sortColumns);
  const { showToast } = useToast();
  const { config: scannerConfig } = useScanner();
  const { data, loading, error, refetch } = useQuery(BarcodesPageDocument, { fetchPolicy: "cache-and-network" });
  const [setProductBarcode, { loading: saving }] = useMutation(SetProductBarcodeDocument);
  const [barcode, setBarcode] = useState("");
  const [productId, setProductId] = useState("");

  // New products are made in the admin, in another tab; show them when coming back
  useEffect(() => {
    const onFocus = () => void refetch();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetch]);

  useScan(({ code, role }) => {
    if (role === "nfc") {
      showToast("Det var et kort. Skann varen med strekkodeleseren.", "danger");
      return;
    }
    setBarcode(normalizeScan(code));
    setProductId("");
  });

  if (loading && !data) return <div>Laster …</div>;
  if (error) return <GQLError error={error} />;
  if (!data?.viewer.isStaff) {
    return <StaffOnly title="Strekkoder" action="endre strekkoder" next="/barcodes" viewer={data?.viewer} />;
  }

  const products = [...data.allProducts].sort((a, b) => a.name.localeCompare(b.name, "nb"));
  const code = normalizeScan(barcode);
  const owner = code ? products.find((product) => product.barcode === code) : undefined;
  const chosen = products.find((product) => product.id === productId);

  const reset = () => {
    setBarcode("");
    setProductId("");
  };

  const save = async (id: string, newBarcode: string, replace: boolean) => {
    try {
      const result = await setProductBarcode({ variables: { productId: id, barcode: newBarcode, replace } });
      const response = result.data?.setProductBarcode;
      if (response?.__typename === "FormErrors") {
        showToast(response.message, "danger");
        return false;
      }
      return response?.__typename === "SetProductBarcodeSuccess";
    } catch (mutationError) {
      console.error("Setting barcode failed", mutationError);
      showToast("Kunne ikke lagre strekkoden.", "danger");
      return false;
    }
  };

  const onLink = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!chosen) return;
    const moving = owner && owner.id !== chosen.id;
    if (moving && !window.confirm(`Strekkoden hører til ${owner.name}. Flytte den til ${chosen.name}?`)) return;
    if (await save(chosen.id, code, !!moving)) {
      showToast(`${chosen.name} har nå strekkoden ${code}.`);
      reset();
    }
  };

  const onRemove = async (product: (typeof products)[number]) => {
    if (!window.confirm(`Fjerne strekkoden ${product.barcode} fra ${product.name}?`)) return;
    if (await save(product.id, "", false)) {
      showToast(`Fjernet strekkoden fra ${product.name}.`);
    }
  };

  return (
    <div>
      <h2>Strekkoder</h2>
      <p>
        Skann en vare for å se hvilken vare strekkoden hører til, koble den til en vare, eller opprett en ny vare med
        den. <Link to="/scanners">Skanneroppsett</Link>
      </p>

      <section className={styles.scanBox} aria-live="polite">
        {!code && (
          <p className={styles.muted}>
            {scannerConfig.devices.barcode.driver === "off"
              ? "Strekkodeleseren er slått av i skanneroppsettet. Skriv inn strekkoden under."
              : "Skann en vare …"}
          </p>
        )}
        {code && (
          <p>
            Strekkode <code className={styles.code}>{code}</code>
          </p>
        )}
        {owner && (
          <>
            <p>
              Hører til <strong>{owner.name}</strong>.
            </p>
            <button type="button" className={styles.scanAction} onClick={() => onRemove(owner)}>
              Fjern strekkoden
            </button>
          </>
        )}
        {code && !owner && <p className={styles.unknown}>Ingen vare har denne strekkoden ennå.</p>}
      </section>

      <form className={styles.form} onSubmit={onLink}>
        <label>
          Strekkode
          <input
            required
            value={barcode}
            onChange={(event) => setBarcode(event.target.value)}
            placeholder="Skann, eller skriv inn"
            autoComplete="off"
            inputMode="numeric"
          />
        </label>
        <label>
          {owner ? "Flytt til vare" : "Vare"}
          <select required value={productId} onChange={(event) => setProductId(event.target.value)}>
            <option value="">Velg vare</option>
            {products.map((product) => (
              <option key={product.id} value={product.id} disabled={product.id === owner?.id}>
                {product.name}
                {product.barcode ? ` (har ${product.barcode})` : ""}
                {product.active ? "" : " – inaktiv"}
              </option>
            ))}
          </select>
          {chosen?.barcode && chosen.id !== owner?.id && (
            <small className={styles.muted}>Strekkoden {chosen.barcode} byttes ut.</small>
          )}
        </label>
        <div className={styles.actions}>
          <button type="submit" className="primary" disabled={saving || !code || !chosen}>
            {owner ? "Flytt strekkoden" : "Koble til vare"}
          </button>
          {code && !owner && (
            <a
              className={styles.buttonLink}
              href={djangoUrl(`/admin/bbs/product/add/?barcode=${encodeURIComponent(code)}`)}
              target="_blank"
              rel="noreferrer"
            >
              Opprett ny vare med strekkoden
            </a>
          )}
          <button type="button" onClick={reset}>
            Start på nytt
          </button>
        </div>
      </form>

      <section className={styles.section}>
        <h3>Varer</h3>
        <p className={styles.muted}>
          {products.filter((product) => !product.barcode).length} av {products.length} varer mangler strekkode.
        </p>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <SortHeader sort={sort} column="name">
                  Vare
                </SortHeader>
                <SortHeader sort={sort} column="barcode">
                  Strekkode
                </SortHeader>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted(products).map((product) => (
                <tr key={product.id} className={clsx({ [styles.inactive]: !product.active })}>
                  <td>{product.name}</td>
                  <td>{product.barcode ? <code>{product.barcode}</code> : <span className={styles.muted}>–</span>}</td>
                  <td>
                    {product.barcode && (
                      <button type="button" onClick={() => onRemove(product)}>
                        Fjern
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Barcodes;
