/**
 * Scanners are input devices that produce codes: a barcode reader produces product
 * barcodes, an NFC reader produces card IDs. How a device delivers its codes (typed
 * as keystrokes, over a serial port, through a local bridge) is up to its driver, so
 * a device can be replaced by configuring another driver, without touching the pages
 * that use the scans.
 */

/** What a device is used for. */
export type ScanRole = "barcode" | "nfc";

export const SCAN_ROLES: ScanRole[] = ["barcode", "nfc"];

export type Scan = {
  /** The code as the device sent it, trimmed. */
  code: string;
  /**
   * Which device it came from, or null when that cannot be told: both devices type
   * as a keyboard and neither has a prefix configured.
   */
  role: ScanRole | null;
};

export type DriverStatus =
  | { state: "off" }
  | { state: "ready"; detail?: string }
  | { state: "connecting"; detail?: string }
  /** The browser needs the user to pick the device once (Web Serial). */
  | { state: "needs-permission"; detail?: string }
  | { state: "unsupported"; detail: string }
  | { state: "error"; detail: string };

export type DriverCallbacks = {
  onScan: (code: string) => void;
  onStatus: (status: DriverStatus) => void;
};

/** A running connection to one device. Started by a driver, stopped by calling stop. */
export type DriverHandle = { stop: () => void };

/**
 * One way of talking to a device. To support a new kind of device, implement this,
 * add it to DRIVERS in drivers/index.ts and give it a config in config.ts.
 */
export type Driver<Options> = {
  label: string;
  description: string;
  start: (options: Options, callbacks: DriverCallbacks) => DriverHandle;
};

/** A message type the kasse simulator (/kasse/simulator) posts to the kasse in its frame, to fake a scan. */
export const SIMULATED_SCAN = "bbs.simulated-scan";
export type SimulatedScanMessage = { type: typeof SIMULATED_SCAN; code: string; role: ScanRole | null };
