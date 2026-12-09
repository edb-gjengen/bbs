/**
 * The form codes are stored and compared in. Must match normalize_scan in bbs/models.py:
 * readers print the same card UID as "04:a2:3b", "04-A2-3B" or "04A23B".
 */
export const normalizeScan = (code: string): string => code.replace(/[\s:-]/g, "").toUpperCase();
