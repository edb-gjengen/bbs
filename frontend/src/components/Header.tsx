import clsx from "clsx";
import React, { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

import styles from "./Header.module.css";
import { djangoUrl } from "../utils/api";

const ADMIN_URL = djangoUrl("/admin/");

const navLinkStyles = ({ isActive }: { isActive: boolean }) => clsx(styles.navLink, { [styles.active]: isActive });

/** What the bar uses every night. A phone has room for the first part of the label. */
const MAIN_LINKS = [
  { to: "/", label: "Kjøp", rest: " drikke", end: true },
  { to: "/deposit", label: "Sett inn", rest: " penger" },
];

/** On a phone these are in the menu, above the admin links. */
const MORE_LINKS = [
  { to: "/log", label: "Logg" },
  { to: "/stats", label: "Statistikk" },
  { to: "/users", label: "Folk" },
];

/** Stock, setup and staff pages, under one menu. */
const ADMIN_LINKS = [
  { to: "/inventory", label: "Varebeholdning" },
  { to: "/report", label: "Rapport" },
  { to: "/cards", label: "Kort" },
  { to: "/barcodes", label: "Strekkoder" },
  { to: "/scanners", label: "Skanneroppsett" },
  { to: "/kasse", label: "Kassemodus" },
  { to: "/meny", label: "Menyskjerm" },
];

const AdminMenu = (): React.JSX.Element => {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLLIElement>(null);
  const { pathname } = useLocation();
  const inAdmin = ADMIN_LINKS.some(({ to }) => pathname.startsWith(to));
  const inMore = MORE_LINKS.some(({ to }) => pathname.startsWith(to));

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <li className={styles.menu} ref={menu}>
      <button
        type="button"
        className={clsx(styles.navLink, styles.menuButton, {
          [styles.active]: inAdmin,
          [styles.activeOnPhone]: inMore,
        })}
        aria-expanded={open}
        aria-controls="admin-menu"
        onClick={() => setOpen(!open)}
      >
        <span className={styles.wideOnly}>Admin</span>
        <span className={styles.phoneOnly}>Meny</span> <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <ul id="admin-menu" className={styles.menuList}>
          {MORE_LINKS.map(({ to, label }) => (
            <li key={to} className={styles.phoneOnly}>
              <NavLink to={to} className={navLinkStyles} onClick={() => setOpen(false)}>
                {label}
              </NavLink>
            </li>
          ))}
          {ADMIN_LINKS.map(({ to, label }) => (
            <li key={to}>
              <NavLink to={to} className={navLinkStyles} onClick={() => setOpen(false)}>
                {label}
              </NavLink>
            </li>
          ))}
          <li>
            <a href={ADMIN_URL} className={styles.navLink}>
              Django-admin
            </a>
          </li>
        </ul>
      )}
    </li>
  );
};

export const Header = (): React.JSX.Element => {
  return (
    <header className={styles.header}>
      <nav className={styles.nav}>
        <NavLink to="/" className={styles.logoNav}>
          <div className={styles.brand}>BBS</div>
          <div className={styles.subtitle}>Biceps Bar System</div>
        </NavLink>
        <ul className={styles.navItems}>
          {MAIN_LINKS.map(({ to, label, rest, end }) => (
            <li key={to}>
              <NavLink to={to} className={navLinkStyles} end={end}>
                {label}
                <span className={styles.wideOnly}>{rest}</span>
              </NavLink>
            </li>
          ))}
          {MORE_LINKS.map(({ to, label }) => (
            <li key={to} className={styles.wideOnly}>
              <NavLink to={to} className={navLinkStyles}>
                {label}
              </NavLink>
            </li>
          ))}
          <AdminMenu />
        </ul>
      </nav>
    </header>
  );
};
