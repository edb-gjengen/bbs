import styles from "./Stats.module.css";

export type UserCount = {
  name: string;
  count: number;
};

/** How many buyers show before the rest are opened */
const TOP = 5;

const sum = (buyers: UserCount[]) => buyers.reduce((total, { count }) => total + count, 0);

const Buyers = ({ buyers, most }: { buyers: UserCount[]; most: number }) => (
  <ol className={styles.buyers}>
    {buyers.map(({ name, count }, index) => (
      // Two people can have the same name
      <li key={index}>
        <span className={styles.buyer}>{name}</span>
        <span className={styles.barSpace} aria-hidden>
          <span className={styles.bar} style={{ width: `${(count / most) * 100}%` }} />
        </span>
        <span className={styles.count}>{count}</span>
      </li>
    ))}
  </ol>
);

/** Who bought a product, for phones, where its pie chart is too small. `userCounts` has the largest first. */
export const ProductBars = ({ name, userCounts }: { name: string; userCounts: UserCount[] }) => {
  const most = userCounts[0].count;
  const rest = userCounts.slice(TOP);
  return (
    <section>
      <h3 className={styles.productName}>
        {name} <span className={styles.sold}>{sum(userCounts)} solgt</span>
      </h3>
      <Buyers buyers={userCounts.slice(0, TOP)} most={most} />
      {rest.length > 0 && (
        <details className={styles.rest}>
          <summary>
            {rest.length} til kjøpte {sum(rest)}
          </summary>
          <Buyers buyers={rest} most={most} />
        </details>
      )}
    </section>
  );
};
