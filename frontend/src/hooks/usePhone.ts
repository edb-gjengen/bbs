import { useSyncExternalStore } from "react";

/** As in the stylesheets */
const PHONE = "(max-width: 640px)";

export const isPhone = () => window.matchMedia(PHONE).matches;

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** Whether the screen is as narrow as a phone's, for what a stylesheet can't change. */
export const usePhone = () => useSyncExternalStore(subscribe, isPhone);
