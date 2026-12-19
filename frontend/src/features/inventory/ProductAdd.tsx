import { useMutation, useQuery } from "@apollo/client/react";
import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { GQLError } from "../../components/GQLError";
import form from "../../components/ScanForm.module.css";
import { useToast } from "../../hooks/useToast";
import { normalizeScan } from "../../scanner/normalize";
import { CreateProductDocument, NewProductPageDocument } from "../../types";
import type { ProductInput } from "../../types";
import { ProductForm } from "./ProductForm";
import { EMPTY } from "./productFields";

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

  if (loading && !data) return <div>Laster …</div>;
  if (error && !data) return <GQLError error={error} />;
  if (!data) return <div>Laster …</div>;

  const onSubmit = async (product: ProductInput) => {
    let response;
    try {
      const result = await createProduct({ variables: { data: product } });
      response = result.data?.createProduct;
    } catch (mutationError) {
      console.error("Creating a product failed", mutationError);
      showToast("Kunne ikke opprette varen. Prøv igjen.", "danger");
      return;
    }
    if (response?.__typename === "FormErrors") showToast(response.message, "danger");
    if (response?.__typename === "CreateProductSuccess" && product.alwaysInStock) {
      showToast(`${response.product.name} er opprettet, og er i salg.`);
      navigate("/inventory");
    } else if (response?.__typename === "CreateProductSuccess") {
      showToast(`${response.product.name} er opprettet. Registrer hvor mange dere har kjøpt.`);
      navigate(`/inventory/add?product=${response.product.id}`);
    }
  };

  return (
    <div className={form.page}>
      <h2>Ny vare</h2>
      <p className={form.intro}>
        Varen kommer i salg når dere har den på lager. Etter at du har opprettet den, kan du registrere hvor mange dere
        har kjøpt.
      </p>
      <ProductForm
        initial={{ ...EMPTY, barcode: normalizeScan(params.get("barcode") ?? "") }}
        others={data.allProducts}
        countries={data.countries}
        saving={saving}
        submitLabel="Opprett vare"
        savingLabel="Oppretter …"
        linkToExisting={(id) => ({ to: `/inventory/add?product=${id}`, text: "Registrer flere på lager" })}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default ProductAdd;
