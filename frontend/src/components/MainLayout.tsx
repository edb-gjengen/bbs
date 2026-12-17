import React from "react";
import { Outlet, useLocation } from "react-router-dom";

import styles from "../App.module.css";
import { useKeyboardSetting } from "../hooks/useKeyboardSetting";
import { DockedKeyboard } from "./DockedKeyboard";
import { ErrorBoundary } from "./ErrorBoundary";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Toast } from "./Toast";
import { Wireframe } from "./Wireframe";

/** The normal pages: menu bar, background grid and footer. */
export const MainLayout = (): React.JSX.Element => {
  const { pathname } = useLocation();
  const [keyboard] = useKeyboardSetting();
  return (
    <>
      <Header />
      <div className={styles.app}>
        <ErrorBoundary path={pathname}>
          <React.Suspense fallback={<div>Laster …</div>}>
            <Outlet />
          </React.Suspense>
        </ErrorBoundary>
        <Wireframe />
      </div>
      <Footer />
      {keyboard && <DockedKeyboard key={pathname} />}
      <Toast />
    </>
  );
};
