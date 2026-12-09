import { keyboardWedgeDriver } from "./keyboardWedge.ts";
import { wcopyDriver } from "./wcopy.ts";
import { webSerialDriver } from "./webSerial.ts";
import { webSocketDriver } from "./webSocket.ts";
import type { DriverKind } from "../config.ts";

/** Every way of connecting a reader, by the name used in ScannerConfig. */
export const DRIVER_INFO: Record<DriverKind, { label: string; description: string }> = {
  keyboard: keyboardWedgeDriver,
  serial: webSerialDriver,
  websocket: webSocketDriver,
  wcopy: wcopyDriver,
  off: { label: "Av", description: "Ingen leser. Alt kan fortsatt velges ved å klikke." },
};

export { keyboardWedgeDriver, wcopyDriver, webSerialDriver, webSocketDriver };
