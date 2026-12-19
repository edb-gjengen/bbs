import { useMutation, useQuery } from "@apollo/client/react";
import React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { GQLError } from "../../components/GQLError";
import form from "../../components/ScanForm.module.css";
import { useToast } from "../../hooks/useToast";
import { EditProductPageDocument, UpdateProductDocument } from "../../types";
import type { ProductInput } from "../../types";
import { ProductForm } from "./ProductForm";
import { typed } from "./productFields";
import type { Extras } from "./productFields";

const ProductEdit = (): React.JSX.Element => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data, loading, error } = useQuery(EditProductPageDocument, { fetchPolicy: "network-only" });
  const [updateProduct, { loading: saving }] = useMutation(UpdateProductDocument, {
    // Every page that lists products shows something from it
    update: (cache, { data }) => {
      if (data?.updateProduct.__typename === "UpdateProductSuccess") cache.evict({ fieldName: "allProducts" });
    },
  });

  if (loading && !data) return <div>Laster …</div>;
  if (error && !data) return <GQLError error={error} />;
  if (!data) return <div>Laster …</div>;

  const product = data.allProducts.find((each) => each.id === id);
  if (!product) {
    return (
      <div className={form.page}>
        <h2>Fant ikke varen</h2>
        <p className={form.intro}>
          Den kan ha blitt slettet. <Link to="/inventory">Tilbake til varebeholdningen</Link>
        </p>
      </div>
    );
  }

  const onSubmit = async (changed: ProductInput, { active, removeImage }: Extras) => {
    let response;
    try {
      const result = await updateProduct({ variables: { id: product.id, data: changed, active, removeImage } });
      response = result.data?.updateProduct;
    } catch (mutationError) {
      console.error("Updating a product failed", mutationError);
      showToast("Kunne ikke lagre endringene. Prøv igjen.", "danger");
      return;
    }
    if (response?.__typename === "FormErrors" || response?.__typename === "ProductNotFound") {
      showToast(response.message, "danger");
    }
    if (response?.__typename === "UpdateProductSuccess") {
      showToast(`Endringene på ${response.product.name} er lagret.`);
      navigate("/inventory");
    }
  };

  return (
    <div className={form.page}>
      <h2>Endre {product.name}</h2>
      <p className={form.intro}>
        {product.alwaysInStock ? "Alltid på lager" : `${product.inventoryAmount} på lager`}. Beholdningen endres med
        varetransaksjoner og salg, ikke her. <Link to={`/inventory/add?product=${product.id}`}>Registrer innkjøp</Link>
      </p>
      <ProductForm
        initial={{
          name: product.name,
          salePriceInt: typed(product.salePriceInt),
          salePriceExt: typed(product.salePriceExt),
          productType: product.productType ?? "",
          menuGroup: product.menuGroup ?? "",
          volumeLiter: typed(product.volumeLiter),
          alcoholPercent: typed(product.alcoholPercent),
          country: product.country?.code ?? "",
          barcode: product.barcode,
        }}
        initialAlwaysInStock={product.alwaysInStock}
        initialActive={product.active}
        initialImageUrl={product.imageUrl}
        others={data.allProducts.filter((each) => each.id !== product.id)}
        countries={data.countries}
        saving={saving}
        submitLabel="Lagre endringer"
        savingLabel="Lagrer …"
        linkToExisting={(otherId) => ({ to: `/inventory/${otherId}/edit`, text: "Endre den i stedet" })}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default ProductEdit;
