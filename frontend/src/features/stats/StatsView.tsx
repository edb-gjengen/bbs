import type { ErrorLike } from "@apollo/client";
import clsx from "clsx";
import React from "react";
import { NavLink } from "react-router-dom";

import styles from "./Stats.module.css";
import { GQLError } from "../../components/GQLError";

const navLinkStyles = ({ isActive }: { isActive: boolean }) => clsx(styles.navLink, { [styles.active]: isActive });

export const StatsNav = () => (
  <nav className={styles.statsNav}>
    <ul>
      <li>
        <NavLink className={navLinkStyles} to="/stats" end>
          Oversikt
        </NavLink>
      </li>
      <li>
        <NavLink className={navLinkStyles} to="/stats/products">
          Produkter
        </NavLink>
      </li>
      <li>
        <NavLink className={navLinkStyles} to="/stats/orders">
          Ordre
        </NavLink>
      </li>
      <li>
        <NavLink className={navLinkStyles} to="/stats/users">
          Folk
        </NavLink>
      </li>
    </ul>
  </nav>
);

export const NoPurchases = () => <p>Ingen kjøp å vise ennå.</p>;

type StatsViewProps = {
  children: React.ReactNode;
  loading: boolean;
  error?: ErrorLike;
  /** Nothing has been bought, so there is nothing to draw */
  empty: boolean;
};

export const StatsView = ({ children, loading, error, empty }: StatsViewProps) => (
  <div className={styles.stats}>
    <h2>Statistikk</h2>
    <StatsNav />
    {loading && <div>Loading...</div>}
    {error && <GQLError error={error} />}
    {!loading && !error && (empty ? <NoPurchases /> : children)}
  </div>
);
