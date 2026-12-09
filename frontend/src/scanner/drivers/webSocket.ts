import type { WebSocketDeviceConfig } from "../config.ts";
import type { Driver } from "../types.ts";

const RECONNECT_MS = 3000;

/**
 * A program on the same machine that reads the device and sends each code as a text
 * message. For readers a browser can't reach by itself, such as PC/SC smart card
 * readers (ACR122U and similar): see tools/nfc-bridge.py.
 */
export const webSocketDriver: Driver<WebSocketDeviceConfig> = {
  label: "Lokal bro (WebSocket)",
  description:
    "Et lite program på maskinen leser enheten og sender kodene hit. For PC/SC-lesere, se tools/nfc-bridge.py.",
  start: (config, { onScan, onStatus }) => {
    let socket: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const connect = () => {
      onStatus({ state: "connecting", detail: config.url });
      try {
        socket = new WebSocket(config.url);
      } catch (error) {
        onStatus({ state: "error", detail: String(error) });
        return;
      }
      socket.onopen = () => onStatus({ state: "ready", detail: config.url });
      socket.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        const code = event.data.trim();
        if (code) onScan(code);
      };
      socket.onclose = () => {
        if (stopped) return;
        onStatus({ state: "connecting", detail: `Får ikke kontakt med ${config.url}, prøver igjen` });
        retry = setTimeout(connect, RECONNECT_MS);
      };
    };
    connect();

    return {
      stop: () => {
        stopped = true;
        clearTimeout(retry);
        socket?.close();
      },
    };
  },
};
