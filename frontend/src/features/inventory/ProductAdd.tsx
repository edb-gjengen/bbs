import { useMutation, useQuery } from "@apollo/client/react";
import React, { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { DecimalInput } from "../../components/DecimalInput";
import { GQLError } from "../../components/GQLError";
import form from "../../components/ScanForm.module.css";
import { useToast } from "../../hooks/useToast";
import { useScan } from "../../scanner/ScannerContext";
import { normalizeScan, withoutScan } from "../../scanner/normalize";
import { CreateProductDocument, NewProductPageDocument } from "../../types";
import type { MenuGroup, ProductType } from "../../types";
import { decimalForApi } from "../../utils/decimal";
import { shrinkImage } from "../../utils/shrinkImage";
import { MENU_GROUP_NAMES } from "../menu/menuGroups";
import { PRODUCT_TYPE_NAMES } from "../menu/productTypes";
import styles from "./ProductAdd.module.css";

const EMPTY = {
  name: "",
  salePriceInt: "",
  salePriceExt: "",
  productType: "",
  menuGroup: "",
  volumeLiter: "",
  alcoholPercent: "",
  country: "",
  barcode: "",
};
type Field = keyof typeof EMPTY;

const sameName = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb") === b.trim().toLocaleLowerCase("nb");

const ProductAdd = (): React.JSX.Element => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [params] = useSearchParams();
  const { data, loading, error } = useQuery(NewProductPageDocument);
  const [createProduct, { loading: saving }] = useMutation(CreateProductDocument, {
    // So that it's there to choose on the other pages
    update: (cache, { data }) => {
      if (data?.createProduct.__typename === "CreateProductSuccess") cache.evict({ fieldName: "allProducts" });
    },
  });
  const [product, setProduct] = useState({ ...EMPTY, barcode: normalizeScan(params.get("barcode") ?? "") });
  /** Poured, like shots, so its stock isn't counted. */
  const [alwaysInStock, setAlwaysInStock] = useState(false);
  /** A data URL. */
  const [image, setImage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useScan(({ code, role }) => {
    // If a field had focus, the reader typed the code into it too
    setProduct((current) => {
      const untyped = Object.fromEntries(
        Object.entries(current).map(([name, value]) => [name, withoutScan(value, code)]),
      ) as typeof EMPTY;
      return { ...untyped, barcode: role === "nfc" ? untyped.barcode : normalizeScan(code) };
    });
    if (role === "nfc") showToast("Det var et kort. Skann varen med strekkodeleseren.", "danger");
  });

  if (loading && !data) return <div>Laster …</div>;
  if (error && !data) return <GQLError error={error} />;
  if (!data) return <div>Laster …</div>;

  const existing = product.name.trim() ? data.allProducts.find(({ name }) => sameName(product.name, name)) : undefined;
  const barcode = normalizeScan(product.barcode);
  const owner = barcode ? data.allProducts.find((each) => each.barcode === barcode) : undefined;
  const countries = [...data.countries].sort((a, b) => a.name.localeCompare(b.name, "nb"));
  const used = new Set(data.allProducts.map(({ country }) => country?.code));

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

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let response;
    try {
      const result = await createProduct({
        variables: {
          data: {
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
        },
      });
      response = result.data?.createProduct;
    } catch (mutationError) {
      console.error("Creating a product failed", mutationError);
      showToast("Kunne ikke opprette varen. Prøv igjen.", "danger");
      return;
    }
    if (response?.__typename === "FormErrors") showToast(response.message, "danger");
    if (response?.__typename === "CreateProductSuccess" && alwaysInStock) {
      showToast(`${response.product.name} er opprettet, og er i salg.`);
      navigate("/inventory");
    } else if (response?.__typename === "CreateProductSuccess") {
      showToast(`${response.product.name} er opprettet. Registrer hvor mange dere har kjøpt.`);
      navigate(`/inventory/add?product=${response.product.id}`);
    }
  };

  const countryOption = ({ code, name, flag }: (typeof countries)[number]) => (
    <option key={code} value={code}>
      {flag} {name}
    </option>
  );

  return (
    <div className={form.page}>
      <h2>Ny vare</h2>
      <p className={form.intro}>
        Varen kommer i salg når dere har den på lager. Etter at du har opprettet den, kan du registrere hvor mange dere
        har kjøpt.
      </p>
      <form className={form.register} onSubmit={onSubmit}>
        <div className={form.wide}>
          <label>
            Navn
            <input {...input("name")} required maxLength={64} autoComplete="off" aria-describedby="name-status" />
          </label>
          {existing && (
            <div id="name-status" className={form.status} role="status">
              <span className={form.notice}>{existing.name} finnes allerede.</span>
              <Link to={`/inventory/add?product=${existing.id}`}>Registrer flere på lager</Link>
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
            For det som skjenkes, som shots, der beholdningen ikke kan telles. Varen kommer i salg med en gang, og blir
            aldri utsolgt.
          </div>
        </div>
        <div className={form.wide}>
          <span id="picture-label">Bilde (valgfritt)</span>
          <div className={styles.picture}>
            {image && <img src={image} alt="Bildet av varen" />}
            {/* The browser's own button is in the browser's language */}
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={onPicture} />
            <button type="button" aria-describedby="picture-label" onClick={() => fileInput.current?.click()}>
              {image ? "Bytt bilde" : "Velg bilde"}
            </button>
            {image && (
              <button type="button" onClick={() => setImage("")}>
                Fjern bildet
              </button>
            )}
          </div>
        </div>
        <div className={form.actions}>
          <button type="submit" className={`primary ${form.submit}`} disabled={saving || !!existing || !!owner}>
            {saving ? "Oppretter …" : "Opprett vare"}
          </button>
          <Link className="tap-target" to="/inventory">
            Avbryt
          </Link>
        </div>
      </form>
    </div>
  );
};

export default ProductAdd;
