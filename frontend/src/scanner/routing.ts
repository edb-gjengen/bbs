import type { KeyboardDeviceConfig } from "./config.ts";
import type { Scan, ScanRole } from "./types.ts";

/**
 * Every keyboard-like device types into the same keyboard, so codes from one shared
 * listener are assigned to a device here: by its prefix, or by being the only device
 * on the keyboard.
 */
export const routeKeyboardScan = (code: string, devices: Partial<Record<ScanRole, KeyboardDeviceConfig>>): Scan => {
  const entries = Object.entries(devices) as [ScanRole, KeyboardDeviceConfig][];

  // Longest prefix first, in case one prefix starts with the other
  const withPrefix = entries
    .filter(([, device]) => device.prefix)
    .sort(([, a], [, b]) => b.prefix.length - a.prefix.length);
  for (const [role, device] of withPrefix) {
    if (code.startsWith(device.prefix)) {
      return { code: code.slice(device.prefix.length).trim(), role };
    }
  }

  const withoutPrefix = entries.filter(([, device]) => !device.prefix);
  return { code, role: withoutPrefix.length === 1 ? withoutPrefix[0][0] : null };
};
