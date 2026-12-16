import { useMutation, useQuery } from "@apollo/client/react";
import clsx from "clsx";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import styles from "./Barcodes.module.css";
import { GQLError } from "../../components/GQLError";
import form from "../../components/ScanForm.module.css";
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
    if (!chosen || !code) return;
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

  const readerOff = scannerConfig.devices.barcode.driver === "off";

  return (
    <div className={form.page}>
      <h2>Strekkoder</h2>
      <p className={form.intro}>
        Koble strekkoden på en vare til varen i BBS, så kan den skannes i kassa. Skann en vare for å se hva strekkoden
        hører til.
      </p>

      <form className={form.register} onSubmit={onLink}>
        <header>
          <h3>Koble til en strekkode</h3>
          <Link className="tap-target" to="/scanners">
            Skanneroppsett
          </Link>
        </header>
        <div className={form.wide}>
          <label>
            Strekkode
            <input
              required
              className={form.code}
              value={barcode}
              onChange={(event) => setBarcode(event.target.value)}
              placeholder={readerOff ? "Skriv inn" : "Skann eller skriv inn"}
              autoComplete="off"
              inputMode="numeric"
              aria-describedby="barcode-status"
            />
          </label>
          <div id="barcode-status" className={form.status} aria-live="polite">
            {owner ? (
              <>
                <span>
                  Hører til <strong>{owner.name}</strong>.
                </span>
                <button type="button" onClick={() => onRemove(owner)}>
                  Fjern strekkoden
                </button>
              </>
            ) : code ? (
              <>
                <span className={form.notice}>Ingen vare har denne strekkoden ennå.</span>
                <a
                  className={styles.buttonLink}
                  href={djangoUrl(`/admin/bbs/product/add/?barcode=${encodeURIComponent(code)}`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Opprett ny vare med strekkoden
                </a>
              </>
            ) : readerOff ? (
              "Strekkodeleseren er slått av i skanneroppsettet."
            ) : (
              "Skann en vare, så fylles strekkoden ut av seg selv."
            )}
          </div>
        </div>
        <label className={form.wide}>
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
        <div className={form.actions}>
          <button type="submit" className={`primary ${form.submit}`} disabled={saving}>
            {owner ? "Flytt strekkoden" : "Koble til vare"}
          </button>
          <button type="button" onClick={reset}>
            Start på nytt
          </button>
        </div>
      </form>

      <section className={form.section}>
        <h3>Varer</h3>
        <p className={styles.muted}>
          {products.filter((product) => !product.barcode).length} av {products.length} varer mangler strekkode.
        </p>
        <div className={form.tableWrap}>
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
