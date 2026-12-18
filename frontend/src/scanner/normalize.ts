/**
 * The form codes are stored and compared in. Must match normalize_scan in bbs/models.py:
 * readers print the same card UID as "04:a2:3b", "04-A2-3B" or "04A23B".
 */
export const normalizeScan = (code: string): string => code.replace(/[\s:-]/g, "").toUpperCase();

/**
 * A field's value without the code a reader in keyboard mode typed into it: the reader types like a keyboard,
 * so the code lands in whichever field has focus before it is known to be a scan.
 */
export const withoutScan = (value: string, code: string): string =>
  code && value.endsWith(code) ? value.slice(0, -code.length) : value;
