import { BEEP, FIND_CARD, buildFrame, parseResponse, uidFromFindCard } from "./wcopyProtocol.ts";
import type { WCopyDeviceConfig } from "../config.ts";
import type { Driver, DriverStatus } from "../types.ts";

/*
 * WebHID isn't in TypeScript's DOM library yet; just what is used here.
 * https://wicg.github.io/webhid/
 */
type HIDInputReportEvent = Event & { data: DataView };
type HIDDevice = EventTarget & {
  opened: boolean;
  vendorId: number;
  productId: number;
  productName: string;
  open: () => Promise<void>;
  sendReport: (reportId: number, data: BufferSource) => Promise<void>;
};
type HIDConnectionEvent = Event & { device: HIDDevice };
type HID = EventTarget & {
  getDevices: () => Promise<HIDDevice[]>;
  requestDevice: (options: { filters: { vendorId: number; productId: number }[] }) => Promise<HIDDevice[]>;
};

const getHid = (): HID | undefined => (navigator as Navigator & { hid?: HID }).hid;

/** The models the vendor software drives with this command set. */
const FILTERS = [
  { vendorId: 0x0416, productId: 0xb030 },
  { vendorId: 0x0416, productId: 0xb058 },
  { vendorId: 0x2518, productId: 0x6022 },
  { vendorId: 0x2518, productId: 0x6018 },
];
const REPORT_SIZE = 64;
// Looking for a card takes the reader up to a few hundred milliseconds
const REPLY_TIMEOUT_MS = 1000;
const RETRY_MS = 3000;

const matches = (device: HIDDevice) =>
  FILTERS.some((filter) => filter.vendorId === device.vendorId && filter.productId === device.productId);

/** Ask the user to pick the reader (needs a click). The browser remembers the choice. */
export const pickWCopyReader = async () => {
  const hid = getHid();
  if (!hid) throw new Error("Nettleseren støtter ikke WebHID");
  await hid.requestDevice({ filters: FILTERS });
};

/** One request at a time, each answered by the reply carrying the next sequence number. */
class WCopyConnection {
  private seq = 0;
  private pending: { seq: number; resolve: (payload: Uint8Array | null) => void } | null = null;
  readonly device: HIDDevice;

  constructor(device: HIDDevice) {
    this.device = device;
    device.addEventListener("inputreport", this.onReport);
  }

  private onReport = (event: Event) => {
    const { data } = event as HIDInputReportEvent;
    const response = parseResponse(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    if (response && this.pending && response.seq === ((this.pending.seq + 1) & 0xffff)) {
      this.pending.resolve(response.payload);
      this.pending = null;
    }
  };

  async request(payload: number[]): Promise<Uint8Array | null> {
    const seq = this.seq;
    this.seq = (seq + 2) & 0xffff;
    const reply = new Promise<Uint8Array | null>((resolve) => {
      this.pending = { seq, resolve };
      setTimeout(() => resolve(null), REPLY_TIMEOUT_MS);
    });
    const report = new Uint8Array(REPORT_SIZE);
    report.set(buildFrame(payload, seq));
    await this.device.sendReport(0, report);
    return reply;
  }

  close() {
    this.device.removeEventListener("inputreport", this.onReport);
    this.pending?.resolve(null);
  }
}

/**
 * The NSCCN wCopy Smart Reader. It never sends anything by itself, so this asks it
 * for the card's UID a few times a second and reports each new card once.
 * Chrome/Edge only; on Linux the browser needs access to the reader's hidraw device
 * (see README).
 */
export const wcopyDriver: Driver<WCopyDeviceConfig> = {
  label: "wCopy NFC-leser (WebHID)",
  description:
    "NSCCN wCopy Smart Reader. BBS spør leseren etter kort flere ganger i sekundet. Krever Chrome/Edge og at du velger leseren én gang.",
  start: (config, { onScan, onStatus }) => {
    const hid = getHid();
    if (!hid) {
      onStatus({ state: "unsupported", detail: "Nettleseren støtter ikke WebHID. Bruk Chrome eller Edge." });
      return { stop: () => {} };
    }

    let stopped = false;
    let connection: WCopyConnection | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const status = (next: DriverStatus) => {
      if (!stopped) onStatus(next);
    };

    const poll = async (current: WCopyConnection) => {
      let lastUid: string | null = null;
      while (!stopped && connection === current) {
        const reply = await current.request(FIND_CARD);
        // No reply at all says nothing about the card, so it doesn't count as taken away
        if (reply) {
          const uid = uidFromFindCard(reply);
          if (uid && uid !== lastUid) {
            onScan(uid);
            if (config.beep) await current.request(BEEP);
          }
          lastUid = uid;
        }
        await new Promise((resolve) => setTimeout(resolve, config.pollIntervalMs));
      }
    };

    const connect = async () => {
      if (stopped || connection) return;
      const device = (await hid.getDevices()).find(matches);
      if (stopped || connection) return;
      if (!device) {
        status({ state: "needs-permission", detail: "Koble til leseren og velg den i skanneroppsettet" });
        return;
      }
      try {
        if (!device.opened) await device.open();
        if (stopped) return;
        connection = new WCopyConnection(device);
        status({ state: "ready", detail: device.productName });
        await poll(connection);
      } catch (error) {
        // Unplugged, or the browser lacks access to the device
        connection?.close();
        connection = null;
        status({ state: "error", detail: String(error) });
        if (!stopped) retry = setTimeout(() => void connect(), RETRY_MS);
      }
    };

    const onConnect = () => void connect();
    const onDisconnect = (event: Event) => {
      if (connection && (event as HIDConnectionEvent).device === connection.device) {
        connection.close();
        connection = null;
        status({ state: "needs-permission", detail: "Leseren ble koblet fra" });
      }
    };
    hid.addEventListener("connect", onConnect);
    hid.addEventListener("disconnect", onDisconnect);
    void connect();

    return {
      stop: () => {
        stopped = true;
        clearTimeout(retry);
        hid.removeEventListener("connect", onConnect);
        hid.removeEventListener("disconnect", onDisconnect);
        connection?.close();
        connection = null;
      },
    };
  },
};
