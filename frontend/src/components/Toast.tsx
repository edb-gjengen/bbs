import clsx from "clsx";
import React from "react";

import { useToast } from "../hooks/useToast";
import styles from "./Toast.module.css";

type ToastProps = {
  /** Corner suits normal pages; the kasse keeps its buttons at the bottom free and uses top. */
  placement?: "corner" | "top";
};

export const Toast = ({ placement = "corner" }: ToastProps): React.JSX.Element => {
  const { hide, message, background, visible } = useToast();

  return (
    <div
      className={clsx(styles.toast, styles[background], {
        [styles.visible]: visible,
        [styles.top]: placement === "top",
      })}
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
