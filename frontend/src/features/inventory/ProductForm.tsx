import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";

import { DecimalInput } from "../../components/DecimalInput";
import form from "../../components/ScanForm.module.css";
import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan, withoutScan } from "../../scanner/normalize";
import type { MenuGroup, ProductInput, ProductType } from "../../types";
import { decimalForApi } from "../../utils/decimal";
import { shrinkImage } from "../../utils/shrinkImage";
import { MENU_GROUP_NAMES } from "../menu/menuGroups";
import { PRODUCT_TYPE_NAMES } from "../menu/productTypes";
import styles from "./ProductAdd.module.css";
import type { Extras, ProductFields } from "./productFields";

type Field = keyof ProductFields;

type Props = {
  initial: ProductFields;
  initialAlwaysInStock?: boolean;
  /** Only when editing: there "I salg" can be changed. A new product goes on sale with its first stock. */
  initialActive?: boolean;
  /** The picture it has now, when editing. */
  initialImageUrl?: string;
  /** The other products, whose names and barcodes it can't take. */
  others: { id: string; name: string; barcode: string; country?: { code: string } | null }[];
  countries: { code: string; name: string; flag: string }[];
  saving: boolean;
  submitLabel: string;
  savingLabel: string;
  /** Where the link beside "finnes allerede" goes. */
  linkToExisting: (id: string) => { to: string; text: string };
  onSubmit: (data: ProductInput, extras: Extras) => void;
};

const sameName = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb") === b.trim().toLocaleLowerCase("nb");

/** The form of Ny vare, and of changing a product. */
export const ProductForm = ({
  initial,
  initialAlwaysInStock = false,
  initialActive,
  initialImageUrl = "",
  others,
  countries: unsorted,
  saving,
  submitLabel,
  savingLabel,
  linkToExisting,
  onSubmit,
}: Props): React.JSX.Element => {
  const { showToast } = useToast();
  const [product, setProduct] = useState(initial);
  /** Poured, like shots, so its stock isn't counted. */
  const [alwaysInStock, setAlwaysInStock] = useState(initialAlwaysInStock);
  const [active, setActive] = useState(initialActive ?? false);
  /** A data URL, of a picture chosen here. */
  const [image, setImage] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editing = initialActive !== undefined;

  useScan(({ code, role }) => {
    // If a field had focus, the reader typed the code into it too
    setProduct((current) => {
      const untyped = Object.fromEntries(
        Object.entries(current).map(([name, value]) => [name, withoutScan(value, code)]),
      ) as ProductFields;
      return { ...untyped, barcode: role === "nfc" ? untyped.barcode : normalizeScan(code) };
    });
    if (role === "nfc") showToast("Det var et kort. Skann varen med strekkodeleseren.", "danger");
  });

  const existing = product.name.trim() ? others.find(({ name }) => sameName(product.name, name)) : undefined;
  const barcode = normalizeScan(product.barcode);
  const owner = barcode ? others.find((each) => each.barcode === barcode) : undefined;
  const countries = [...unsorted].sort((a, b) => a.name.localeCompare(b.name, "nb"));
  const used = new Set(others.map(({ country }) => country?.code));
  const shown = image || (removeImage ? "" : initialImageUrl);

  const input = (name: Field) => ({
    name,
    value: product[name],
    onChange: ({ target }: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setProduct((current) => ({ ...current, [name]: target.value })),
  });

  const onPicture = async ({ target }: React.ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    // So that the same file can be chosen again after it's removed
    target.value = "";
    if (!file) return;
    try {
      setImage(await shrinkImage(file));
    } catch (imageError) {
      console.error("Reading the picture failed", imageError);
      showToast("Kan ikke åpne bildet. Prøv et annet, helst JPEG eller PNG.", "danger");
    }
  };

  const onRemovePicture = () => {
    setImage("");
    setRemoveImage(true);
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(
      {
        name: product.name,
        salePriceInt: decimalForApi(product.salePriceInt),
        salePriceExt: decimalForApi(product.salePriceExt),
        productType: (product.productType || null) as ProductType | null,
        menuGroup: (product.menuGroup || null) as MenuGroup | null,
        volumeLiter: product.volumeLiter.trim() ? decimalForApi(product.volumeLiter, 3) : null,
        alcoholPercent: product.alcoholPercent.trim() ? decimalForApi(product.alcoholPercent, 1) : null,
        country: product.country,
        barcode,
        alwaysInStock,
        // Without "data:image/webp;base64,"
        image: image.slice(image.indexOf(",") + 1),
      },
      { active, removeImage: removeImage && !image },
    );
  };

  const countryOption = ({ code, name, flag }: (typeof countries)[number]) => (
    <option key={code} value={code}>
      {flag} {name}
    </option>
  );
  const link = existing && linkToExisting(existing.id);

  return (
    <form className={form.register} onSubmit={submit}>
      <div className={form.wide}>
        <label>
          Navn
          <input {...input("name")} required maxLength={64} autoComplete="off" aria-describedby="name-status" />
        </label>
        {existing && link && (
          <div id="name-status" className={form.status} role="status">
            <span className={form.notice}>{existing.name} finnes allerede.</span>
            <Link to={link.to}>{link.text}</Link>
          </div>
        )}
      </div>
      <label>
        Internpris (kr)
        <DecimalInput {...input("salePriceInt")} required max={10_000} />
      </label>
      <label>
        Eksternpris (kr)
        <DecimalInput {...input("salePriceExt")} required max={10_000} />
      </label>
      <div className={form.wide}>
        <label>
          Strekkode (valgfritt)
          <input
            {...input("barcode")}
            className={form.code}
            placeholder="Skann eller skriv inn"
            autoComplete="off"
            maxLength={64}
            aria-describedby="barcode-status"
          />
        </label>
        {owner && (
          <div id="barcode-status" className={form.status} role="status">
            <span className={form.notice}>Hører allerede til {owner.name}.</span>
          </div>
        )}
      </div>
      <label>
        Type (valgfritt)
        <select {...input("productType")}>
          <option value="">Ikke valgt</option>
          {Object.entries(PRODUCT_TYPE_NAMES).map(([type, name]) => (
            <option key={type} value={type}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Gruppe på menyen (valgfritt)
        <select {...input("menuGroup")}>
          <option value="">Ikke valgt</option>
          {Object.entries(MENU_GROUP_NAMES).map(([group, name]) => (
            <option key={group} value={group}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Land (valgfritt)
        <select {...input("country")}>
          <option value="">Ikke valgt</option>
          <optgroup label="Brukt på andre varer">
            {countries.filter(({ code }) => used.has(code)).map(countryOption)}
          </optgroup>
          <optgroup label="Andre land">{countries.filter(({ code }) => !used.has(code)).map(countryOption)}</optgroup>
        </select>
      </label>
      <label>
        Volum i liter (valgfritt)
        <DecimalInput {...input("volumeLiter")} decimals={3} max={100} placeholder="F.eks. 0,33" />
      </label>
      <label>
        Alkohol i prosent (valgfritt)
        <DecimalInput {...input("alcoholPercent")} decimals={1} max={100} placeholder="F.eks. 4,7" />
      </label>
      <div className={form.wide}>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={alwaysInStock}
            onChange={(event) => setAlwaysInStock(event.target.checked)}
            aria-describedby="always-in-stock-help"
          />
          Alltid på lager
        </label>
        <div id="always-in-stock-help" className={form.status}>
          {editing
            ? "For det som skjenkes, som shots, der beholdningen ikke kan telles. Varen blir aldri utsolgt."
            : "For det som skjenkes, som shots, der beholdningen ikke kan telles. Varen kommer i salg med en gang, og blir aldri utsolgt."}
        </div>
      </div>
      {editing && (
        <div className={form.wide}>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
              aria-describedby="active-help"
            />
            I salg
          </label>
          <div id="active-help" className={form.status}>
            Varer som ikke er i salg, vises ikke på menyen. En vare kommer i salg av seg selv når dere registrerer flere
            på lager, og går ut av salg når den er utsolgt.
          </div>
        </div>
      )}
      <div className={form.wide}>
        <span id="picture-label">Bilde (valgfritt)</span>
        <div className={styles.picture}>
          {shown && <img src={shown} alt="Bildet av varen" />}
          {/* The browser's own button is in the browser's language */}
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={onPicture} />
          <button type="button" aria-describedby="picture-label" onClick={() => fileInput.current?.click()}>
            {shown ? "Bytt bilde" : "Velg bilde"}
          </button>
          {shown && (
            <button type="button" onClick={onRemovePicture}>
              Fjern bildet
            </button>
          )}
        </div>
      </div>
      <div className={form.actions}>
        <button type="submit" className={`primary ${form.submit}`} disabled={saving || !!existing || !!owner}>
          {saving ? savingLabel : submitLabel}
        </button>
        <Link className="tap-target" to="/inventory">
          Avbryt
        </Link>
      </div>
    </form>
  );
};
