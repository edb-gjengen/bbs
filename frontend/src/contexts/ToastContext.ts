import React from "react";

export type Background = "primary" | "danger";

/** Long enough to read and act on: something went through after all, and only the rest should be registered. */
export const ALREADY_REGISTERED_MS = 20_000;

export interface ToastProps {
  visible: boolean;
  message: string;
  showToast: (message: string, background?: Background, duration?: number) => void;
  hide: () => void;
  background: Background;
}

export const defaultToastState: ToastProps = {
  // FIXME: revert
  visible: false,
  message: "",
  showToast: () => {},
  hide: () => {},
  background: "primary",
};

export const ToastContext = React.createContext<ToastProps>(defaultToastState);
