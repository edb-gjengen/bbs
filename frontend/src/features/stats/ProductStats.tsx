import { useQuery } from "@apollo/client/react";

import { usePhone } from "../../hooks/usePhone";
import { AllProductStatsDocument } from "../../types";
import { ProductBars } from "./ProductBars";
import { ProductPie } from "./ProductPie";
import styles from "./Stats.module.css";
import { StatsView } from "./StatsView";
import { pieSlices } from "./pieSlices";
import type { UserCount } from "./pieSlices";
import { usePeriod } from "./usePeriod";

const ProductStats = () => {
  const { period, range } = usePeriod();
  const phone = usePhone();
  const { data, loading, error } = useQuery(AllProductStatsDocument, {
    variables: { active: true, ...range },
  });

  const products = (data?.allProducts || []).map(({ id, name, userCounts }) => ({
    id,
    name,
    userCounts: userCounts as UserCount[],
    slices: pieSlices(userCounts as UserCount[]),
  }));
  const sold = products.filter((product) => product.userCounts.length);
  const unsold = products.filter((product) => !product.userCounts.length);

  return (
    <StatsView loading={loading && !data} error={error} empty={!sold.length}>
      <div className={styles.products}>
        {phone && sold.map(({ id, name, userCounts }) => <ProductBars key={id} name={name} userCounts={userCounts} />)}
        {!phone &&
          sold.map((product) => (
            <div key={product.id}>
              {product.name}
              <div className={styles.productChart}>
                <ProductPie slices={product.slices} />
              </div>
            </div>
          ))}
      </div>
      {unsold.length > 0 && (
        <section>
          <h3>{period === "all" ? "Ikke solgt ennå" : "Ikke solgt i perioden"}</h3>
          <ul className={styles.unsold}>
            {unsold.map((product) => (
              <li key={product.id}>{product.name}</li>
            ))}
          </ul>
        </section>
      )}
    </StatsView>
  );
};
export default ProductStats;
