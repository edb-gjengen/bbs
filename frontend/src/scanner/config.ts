import type { ScanRole } from "./types.ts";

export type KeyboardDeviceConfig = {
  driver: "keyboard";
  /**
   * Characters the device sends before each code, to tell it apart from the other
   * device when both type as a keyboard. Stripped from the code. Empty for none.
   */
  prefix: string;
};

export type SerialDeviceConfig = {
  driver: "serial";
  baudRate: number;
  /** A port was picked in the settings page. Built-in COM ports (common on POS terminals) have no USB IDs. */
  picked?: boolean;
  /** Identifies the port picked in the settings page, to reopen it on the next visit. */
  usbVendorId?: number;
  usbProductId?: number;
};

/** Whether a serial port was picked; settings saved before `picked` existed only have the USB IDs. */
export const isSerialPortPicked = (config: SerialDeviceConfig) => !!config.picked || config.usbVendorId !== undefined;

export type WebSocketDeviceConfig = {
  driver: "websocket";
  url: string;
};

export type WCopyDeviceConfig = {
  driver: "wcopy";
  /** How often to ask the reader for a card. */
  pollIntervalMs: number;
  /** Let the reader beep when it reads a new card. */
  beep: boolean;
};

export type OffDeviceConfig = { driver: "off" };

export type DeviceConfig =
  KeyboardDeviceConfig | SerialDeviceConfig | WebSocketDeviceConfig | WCopyDeviceConfig | OffDeviceConfig;

export type DriverKind = DeviceConfig["driver"];

export type KeyboardSettings = {
  /** Bursts typed slower than this on average (ms per key) are a person typing, not a device. */
  maxKeyIntervalMs: number;
  /** Shorter bursts are ignored. */
  minLength: number;
};

export type ScannerConfig = {
  devices: Record<ScanRole, DeviceConfig>;
  keyboard: KeyboardSettings;
};

/** Fresh settings for each driver, used when switching a device to it. */
export const DEVICE_DEFAULTS: { [Kind in DriverKind]: Extract<DeviceConfig, { driver: Kind }> } = {
  keyboard: { driver: "keyboard", prefix: "" },
  // 57600 is the SG20T's default; USB virtual COM ports mostly ignore it anyway
  serial: { driver: "serial", baudRate: 57600 },
  websocket: { driver: "websocket", url: "ws://127.0.0.1:8765" },
  wcopy: { driver: "wcopy", pollIntervalMs: 250, beep: true },
  off: { driver: "off" },
};

/**
 * Out of the box both readers act as USB keyboards (the factory setting of the
 * Intermec SG20T and of most generic USB NFC readers), so no setup is needed.
 * Without any reader plugged in nothing happens, and everything is still clickable.
 */
export const DEFAULT_CONFIG: ScannerConfig = {
  devices: {
    barcode: DEVICE_DEFAULTS.keyboard,
    nfc: DEVICE_DEFAULTS.keyboard,
  },
  keyboard: { maxKeyIntervalMs: 30, minLength: 4 },
};

const STORAGE_KEY = "bbs.scanners";

/** The settings are per machine, since that's where the readers are plugged in. */
export const loadConfig = (): ScannerConfig => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!stored) return DEFAULT_CONFIG;
    return {
      devices: { ...DEFAULT_CONFIG.devices, ...stored.devices },
      keyboard: { ...DEFAULT_CONFIG.keyboard, ...stored.keyboard },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
};

export const saveConfig = (config: ScannerConfig) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
};
