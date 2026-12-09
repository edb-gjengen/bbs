import clsx from "clsx";
import React from "react";

import styles from "./Toast.module.css";
import { useToast } from "../hooks/useToast";

export const Toast = (): React.JSX.Element => {
  const { hide, message, background, visible } = useToast();

  return (
    <div
      className={clsx(styles.toast, styles[background], { [styles.visible]: visible })}
      role={background === "danger" ? "alert" : "status"}
      aria-live={background === "danger" ? "assertive" : "polite"}
      aria-atomic="true"
      aria-hidden={!visible}
    >
      <span className={styles.message}>{message}</span>
      <button type="button" aria-label="Lukk" onClick={hide} className={styles.close} tabIndex={visible ? 0 : -1}>
        ×
      </button>
    </div>
  );
};
