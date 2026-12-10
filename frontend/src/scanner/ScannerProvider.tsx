import React, { ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { ScanListener, ScannerContext } from "./ScannerContext";
import { KeyboardDeviceConfig, ScannerConfig, loadConfig, saveConfig } from "./config";
import { keyboardWedgeDriver, wcopyDriver, webSerialDriver, webSocketDriver } from "./drivers";
import { routeKeyboardScan } from "./routing";
import { DriverHandle, DriverStatus, SCAN_ROLES, SIMULATED_SCAN, Scan, ScanRole } from "./types";

const OFF: DriverStatus = { state: "off" };
/** How long a scan waits for a page to listen, e.g. while the page is still loading. */
const UNHEARD_SCAN_MS = 3000;

/** Runs the readers configured for this machine and hands their scans to useScan. */
export const ScannerProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const [config, setConfigState] = useState(loadConfig);
  const [driverStatus, setDriverStatus] = useState<Record<ScanRole, DriverStatus>>({ barcode: OFF, nfc: OFF });
  const listeners = useRef(new Set<ScanListener>());
  // A card resting on a reader is reported only once, possibly before any page listens
  const unheard = useRef<{ scan: Scan; at: number } | null>(null);

  const subscribe = useCallback((listener: ScanListener) => {
    listeners.current.add(listener);
    const waiting = unheard.current;
    unheard.current = null;
    if (waiting && Date.now() - waiting.at < UNHEARD_SCAN_MS) {
      setTimeout(() => listener(waiting.scan), 0);
    }
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const setConfig = useCallback((next: ScannerConfig) => {
    saveConfig(next);
    setConfigState(next);
  }, []);

  useEffect(() => {
    const emit = (scan: Scan) => {
      if (!listeners.current.size) {
        unheard.current = { scan, at: Date.now() };
        return;
      }
      listeners.current.forEach((listener) => listener(scan));
    };
    const setStatusOf = (roles: ScanRole[]) => (status: DriverStatus) =>
      setDriverStatus((previous) => ({ ...previous, ...Object.fromEntries(roles.map((role) => [role, status])) }));

    const handles: DriverHandle[] = [];
    const keyboardDevices: Partial<Record<ScanRole, KeyboardDeviceConfig>> = {};
    for (const role of SCAN_ROLES) {
      const device = config.devices[role];
      const callbacks = { onScan: (code: string) => emit({ code, role }), onStatus: setStatusOf([role]) };
      if (device.driver === "keyboard") keyboardDevices[role] = device;
      if (device.driver === "serial") handles.push(webSerialDriver.start(device, callbacks));
      if (device.driver === "websocket") handles.push(webSocketDriver.start(device, callbacks));
      if (device.driver === "wcopy") handles.push(wcopyDriver.start(device, callbacks));
    }

    // One listener serves every device in keyboard mode, since they all type into the same keyboard
    const keyboardRoles = Object.keys(keyboardDevices) as ScanRole[];
    if (keyboardRoles.length) {
      handles.push(
        keyboardWedgeDriver.start(config.keyboard, {
          onScan: (code) => emit(routeKeyboardScan(code, keyboardDevices)),
          onStatus: setStatusOf(keyboardRoles),
        }),
      );
    }

    // The kasse simulator shows the kasse in a frame and sends it test scans. Only the page that framed it,
    // on the same site, can do so.
    if (window.parent !== window) {
      const onMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin || event.source !== window.parent) return;
        const data = event.data as { type?: unknown; code?: unknown; role?: unknown } | null;
        if (data?.type !== SIMULATED_SCAN || typeof data.code !== "string") return;
        emit({ code: data.code, role: data.role === "barcode" || data.role === "nfc" ? data.role : null });
      };
      window.addEventListener("message", onMessage);
      handles.push({ stop: () => window.removeEventListener("message", onMessage) });
    }

    return () => handles.forEach((handle) => handle.stop());
  }, [config]);

  const status = Object.fromEntries(
    SCAN_ROLES.map((role) => [role, config.devices[role].driver === "off" ? OFF : driverStatus[role]]),
  ) as Record<ScanRole, DriverStatus>;

  return <ScannerContext.Provider value={{ config, setConfig, status, subscribe }}>{children}</ScannerContext.Provider>;
};
