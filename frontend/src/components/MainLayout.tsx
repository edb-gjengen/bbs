import React from "react";
import { Outlet } from "react-router-dom";

import { Footer } from "./Footer";
import { Header } from "./Header";
import { Toast } from "./Toast";
import { Wireframe } from "./Wireframe";
import styles from "../App.module.css";

/** The normal pages: menu bar, background grid and footer. */
export const MainLayout = (): React.JSX.Element => (
  <>
    <Header />
    <div className={styles.app}>
      <React.Suspense fallback={<div>Loading...</div>}>
        <Outlet />
      </React.Suspense>
      <Wireframe />
    </div>
    <Footer />
    <Toast />
  </>
);
