import { useSyncExternalStore } from "react";

const STORAGE_KEY = "bbs.onScreenKeyboard";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const read = () => localStorage.getItem(STORAGE_KEY) === "on";

const write = (on: boolean) => {
  localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  listeners.forEach((listener) => listener());
};

/** Whether this machine shows a keyboard on the screen. Off unless turned on, since phones have their own. */
export const useKeyboardSetting = () => [useSyncExternalStore(subscribe, read), write] as const;
