import { isSerialPortPicked, type SerialDeviceConfig } from "../config.ts";
import type { Driver, DriverCallbacks } from "../types.ts";

/*
 * Web Serial isn't in TypeScript's DOM library yet; just what is used here.
 * https://wicg.github.io/serial/
 */
type SerialPortInfo = { usbVendorId?: number; usbProductId?: number };
export type SerialPort = EventTarget & {
  readable: ReadableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  getInfo: () => SerialPortInfo;
};
type Serial = EventTarget & {
  getPorts: () => Promise<SerialPort[]>;
  requestPort: (options?: { filters?: SerialPortInfo[] }) => Promise<SerialPort>;
};

export const getSerial = (): Serial | undefined => (navigator as Navigator & { serial?: Serial }).serial;

const RETRY_MS = 3000;
/** A code without a line ending (scanner postamble set to "None") counts as done after this pause. */
const IDLE_FLUSH_MS = 100;

const hex = (n?: number) => (n === undefined ? "?" : n.toString(16).padStart(4, "0"));
export const describePort = (info: SerialPortInfo) =>
  info.usbVendorId === undefined ? "Innebygd serieport" : `USB ${hex(info.usbVendorId)}:${hex(info.usbProductId)}`;

const matches = (port: SerialPort, config: SerialDeviceConfig) => {
  const info = port.getInfo();
  return info.usbVendorId === config.usbVendorId && info.usbProductId === config.usbProductId;
};

/**
 * Ask the user to pick a port (needs a click). Returns the settings that reopen it later. A built-in COM
 * port has no USB IDs, and is found again as the granted port without them.
 */
export const pickSerialPort = async (): Promise<
  Pick<SerialDeviceConfig, "picked" | "usbVendorId" | "usbProductId">
> => {
  const serial = getSerial();
  if (!serial) throw new Error("Nettleseren støtter ikke Web Serial");
  const info = (await serial.requestPort()).getInfo();
  return { picked: true, usbVendorId: info.usbVendorId, usbProductId: info.usbProductId };
};

/** Splits incoming text into lines; each non-empty line is one code. */
export class LineSplitter {
  private pending = "";

  push(text: string): string[] {
    const parts = (this.pending + text).split(/\r\n|\r|\n/);
    this.pending = parts.pop() ?? "";
    return parts.map((line) => line.trim()).filter(Boolean);
  }

  /** Whatever came after the last line ending, as a code of its own. */
  flush(): string[] {
    const rest = this.pending.trim();
    this.pending = "";
    return rest ? [rest] : [];
  }
}

const readPort = async (
  port: SerialPort,
  config: SerialDeviceConfig,
  { onScan, onStatus }: DriverCallbacks,
  isStopped: () => boolean,
  setReader: (reader: ReadableStreamDefaultReader<Uint8Array> | null) => void,
) => {
  await port.open({ baudRate: config.baudRate });
  onStatus({ state: "ready", detail: describePort(port.getInfo()) });
  const decoder = new TextDecoder();
  const lines = new LineSplitter();
  let idle: ReturnType<typeof setTimeout> | undefined;
  try {
    while (port.readable && !isStopped()) {
      const reader = port.readable.getReader();
      setReader(reader);
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          lines.push(decoder.decode(value, { stream: true })).forEach(onScan);
          clearTimeout(idle);
          idle = setTimeout(() => lines.flush().forEach(onScan), IDLE_FLUSH_MS);
        }
      } finally {
        reader.releaseLock();
        setReader(null);
      }
    }
  } finally {
    clearTimeout(idle);
    await port.close().catch(() => {});
  }
};

/**
 * Devices that show up as a serial port and send one code per line: the Intermec
 * SG20T in USB serial (USB-COM) mode, and NFC readers with a serial interface.
 * Chrome and Edge only. The port is picked once in the settings page, then reopened
 * whenever the page loads or the device is plugged back in.
 */
export const webSerialDriver: Driver<SerialDeviceConfig> = {
  label: "USB-seriell",
  description:
    "Leseren dukker opp som en seriellport og sender én kode per linje. Krever Chrome/Edge og at du velger enheten én gang.",
  start: (config, callbacks) => {
    const serial = getSerial();
    if (!serial) {
      callbacks.onStatus({
        state: "unsupported",
        detail: "Nettleseren støtter ikke Web Serial. Bruk Chrome eller Edge.",
      });
      return { stop: () => {} };
    }
    if (!isSerialPortPicked(config)) {
      callbacks.onStatus({ state: "needs-permission", detail: "Velg enheten i skanneroppsettet" });
      return { stop: () => {} };
    }

    let stopped = false;
    let running = false;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = async () => {
      if (stopped || running) return;
      const port = (await serial.getPorts()).find((p) => matches(p, config));
      if (stopped || running) return;
      if (!port) {
        callbacks.onStatus({ state: "connecting", detail: "Venter på at enheten kobles til" });
        return;
      }
      running = true;
      callbacks.onStatus({ state: "connecting", detail: describePort(port.getInfo()) });
      try {
        await readPort(
          port,
          config,
          callbacks,
          () => stopped,
          (r) => (reader = r),
        );
        if (!stopped) callbacks.onStatus({ state: "connecting", detail: "Enheten ble koblet fra" });
      } catch (error) {
        if (!stopped) {
          // Such as the port still closing after the last page; try again shortly
          callbacks.onStatus({ state: "error", detail: String(error) });
          retry = setTimeout(() => void connect(), RETRY_MS);
        }
      } finally {
        running = false;
      }
    };

    const onConnect = () => void connect();
    serial.addEventListener("connect", onConnect);
    void connect();

    return {
      stop: () => {
        stopped = true;
        clearTimeout(retry);
        serial.removeEventListener("connect", onConnect);
        reader?.cancel().catch(() => {});
      },
    };
  },
};
