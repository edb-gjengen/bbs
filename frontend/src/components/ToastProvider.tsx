import React, { useRef, useState } from "react";
import type { ReactNode } from "react";

import { ToastContext, defaultToastState } from "../contexts/ToastContext";
import type { Background } from "../contexts/ToastContext";

/** Errors stay a little longer, since they usually ask the reader to do something. */
const DURATION_MS: Record<Background, number> = { primary: 3000, danger: 5000 };

type ToastProviderProps = {
  children: ReactNode;
};

export const ToastProvider = ({ children }: ToastProviderProps): React.JSX.Element => {
  const [visible, setVisible] = useState(defaultToastState.visible);
  const [message, setMessage] = useState(defaultToastState.message);
  const [background, setBackground] = useState(defaultToastState.background);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hide = () => {
    clearTimeout(timer.current);
    setVisible(false);
  };

  const showToast = (
    newMessage: string,
    newBackground: Background = "primary",
    duration = DURATION_MS[newBackground],
  ) => {
    setMessage(newMessage);
    setBackground(newBackground);
    setVisible(true);
    // Each message gets its full time, also when it replaces one still showing
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), duration);
  };

  return (
    <ToastContext.Provider value={{ visible, showToast, message, hide, background }}>{children}</ToastContext.Provider>
  );
};
