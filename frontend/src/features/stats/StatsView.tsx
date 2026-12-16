import type { ErrorLike } from "@apollo/client";
import clsx from "clsx";
import React from "react";
import { NavLink, useLocation } from "react-router-dom";

import { GQLError } from "../../components/GQLError";
import { PeriodPicker } from "./PeriodPicker";
import styles from "./Stats.module.css";
import { usePeriod } from "./usePeriod";

const navLinkStyles = ({ isActive }: { isActive: boolean }) => clsx(styles.navLink, { [styles.active]: isActive });

export const StatsNav = () => {
  // The period is in there
  const { search } = useLocation();
  return (
    <nav className={styles.statsNav}>
      <ul>
        <li>
          <NavLink className={navLinkStyles} to={{ pathname: "/stats", search }} end>
            Oversikt
          </NavLink>
        </li>
        <li>
          <NavLink className={navLinkStyles} to={{ pathname: "/stats/products", search }}>
            Produkter
          </NavLink>
        </li>
        <li>
          <NavLink className={navLinkStyles} to={{ pathname: "/stats/orders", search }}>
            Ordre
          </NavLink>
        </li>
        <li>
          <NavLink className={navLinkStyles} to={{ pathname: "/stats/users", search }}>
            Folk
          </NavLink>
        </li>
      </ul>
    </nav>
  );
};

export const NoPurchases = () => <p>Ingen kjøp å vise ennå.</p>;

type StatsViewProps = {
  children: React.ReactNode;
  loading: boolean;
  error?: ErrorLike;
  /** Nothing has been bought, so there is nothing to draw */
  empty: boolean;
};

export const StatsView = ({ children, loading, error, empty }: StatsViewProps) => {
  const { period } = usePeriod();
  const nothing = period === "all" ? <NoPurchases /> : <p>Ingen kjøp i denne perioden.</p>;
  return (
    <div className={styles.stats}>
      <h2>Statistikk</h2>
      <StatsNav />
      <PeriodPicker />
      {loading && <div>Laster …</div>}
      {error && <GQLError error={error} />}
      {!loading && !error && (empty ? nothing : children)}
    </div>
  );
};
