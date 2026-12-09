import { createContext, useContext, useEffect, useEffectEvent } from "react";

import { DEFAULT_CONFIG, ScannerConfig } from "./config";
import type { DriverStatus, Scan, ScanRole } from "./types";

export type ScanListener = (scan: Scan) => void;

export type ScannerContextValue = {
  config: ScannerConfig;
  setConfig: (config: ScannerConfig) => void;
  status: Record<ScanRole, DriverStatus>;
  subscribe: (listener: ScanListener) => () => void;
};

export const ScannerContext = createContext<ScannerContextValue>({
  config: DEFAULT_CONFIG,
  setConfig: () => {},
  status: { barcode: { state: "off" }, nfc: { state: "off" } },
  subscribe: () => () => {},
});

export const useScanner = () => useContext(ScannerContext);

/** Call handler for every scan while the component is mounted. */
export const useScan = (handler: ScanListener) => {
  const { subscribe } = useScanner();
  const onScan = useEffectEvent(handler);
  useEffect(() => subscribe((scan) => onScan(scan)), [subscribe]);
};
