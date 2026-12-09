import type { KeyboardSettings } from "../config.ts";
import type { Driver } from "../types.ts";

/** A pause this long (or 3× the allowed average, if more) means a new burst starts. */
const MIN_RESET_GAP_MS = 100;

/**
 * Collects keystrokes into codes. A device in keyboard mode types a whole code within
 * a few milliseconds and ends it with Enter (or Tab); a person types much slower.
 * The average speed of the whole burst decides, so one late keystroke (the page
 * being busy for a moment) doesn't split a scan.
 */
export class WedgeBuffer {
  private buffer = "";
  private firstAt = 0;
  private lastAt = -Infinity;
  private settings: KeyboardSettings;

  constructor(settings: KeyboardSettings) {
    this.settings = settings;
  }

  /**
   * Feed one key (KeyboardEvent.key) pressed at time `at` (ms). Returns the code when
   * the key ended a scan; the caller should then swallow that key, so the Enter does
   * not also press whichever button has focus.
   */
  key(key: string, at: number): string | null {
    const resetGap = Math.max(MIN_RESET_GAP_MS, 3 * this.settings.maxKeyIntervalMs);
    if (at - this.lastAt > resetGap) {
      this.buffer = "";
    }

    if (key === "Enter" || key === "Tab") {
      const code = this.buffer;
      const averageGap = (this.lastAt - this.firstAt) / Math.max(code.length - 1, 1);
      this.buffer = "";
      this.lastAt = at;
      const isScan = code.trim().length >= this.settings.minLength && averageGap <= this.settings.maxKeyIntervalMs;
      return isScan ? code.trim() : null;
    }

    // Printable characters only; modifier keys like Shift arrive as "Shift" and are skipped
    if (key.length === 1) {
      if (!this.buffer) this.firstAt = at;
      this.buffer += key;
      this.lastAt = at;
    }
    return null;
  }
}

/**
 * USB HID "keyboard wedge" devices: the Intermec SG20T in its default USB keyboard
 * mode, and most generic USB NFC readers. Needs no permission or setup. If a text
 * field has focus, the code is typed into it as well.
 */
export const keyboardWedgeDriver: Driver<KeyboardSettings> = {
  label: "USB-tastatur",
  description:
    "Leseren later som den er et tastatur og skriver koden etterfulgt av Enter. Standard for de fleste lesere.",
  start: (settings, { onScan, onStatus }) => {
    const buffer = new WedgeBuffer(settings);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
      const code = buffer.key(event.key, event.timeStamp);
      if (code === null) return;
      event.preventDefault();
      event.stopPropagation();
      onScan(code);
    };
    window.addEventListener("keydown", onKeyDown, true);
    onStatus({ state: "ready", detail: "Lytter etter skanninger fra tastaturet" });
    return { stop: () => window.removeEventListener("keydown", onKeyDown, true) };
  },
};
