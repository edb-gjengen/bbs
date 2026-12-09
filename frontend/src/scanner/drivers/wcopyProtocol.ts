/**
 * The NSCCN "wCopy Smart Reader" (USB 0416:b030 and relatives), a PN532-based NFC
 * reader/copier. Worked out from its Windows software (nfcPro) and the device itself:
 * it takes ACR122-style APDUs, wrapped in its own frame, as 64-byte HID reports.
 *
 *   request:  01 <len> <seq lo> <seq hi> <apdu…>  <checksum> FE
 *   response: 02 <len> <seq+1 lo> <seq+1 hi> <data…> <checksum> FD
 *
 * len is the whole frame's length (payload + 6), checksum is the byte sum of
 * everything before it, inverted. The software counts seq up by 2 per request.
 */

/**
 * Look for a card: PN532 InListPassiveTarget (D4 4A, one ISO 14443 type A target)
 * passed through with the ACR122 direct-transmit APDU. The reader's own Get UID
 * (FF CA 00 00 00) can't be used to see whether a card is there: it keeps returning
 * the last card it saw after that card is gone.
 */
export const FIND_CARD = [0xff, 0x00, 0x00, 0x00, 0x04, 0xd4, 0x4a, 0x01, 0x00];
/** ACR122 LED/buzzer control: one short beep. */
export const BEEP = [0xff, 0x00, 0x40, 0x50, 0x04, 0x01, 0x01, 0x01, 0x01];

const checksum = (bytes: ArrayLike<number>, end: number) => {
  let sum = 0;
  for (let i = 0; i < end; i++) sum += bytes[i];
  return ~sum & 0xff;
};

export const buildFrame = (payload: number[], seq: number): Uint8Array => {
  const body = [0x01, payload.length + 6, seq & 0xff, (seq >> 8) & 0xff, ...payload];
  return Uint8Array.from([...body, checksum(body, body.length), 0xfe]);
};

/** The sequence number and data of a response, or null if it isn't a valid one. */
export const parseResponse = (data: Uint8Array): { seq: number; payload: Uint8Array } | null => {
  const length = data[1];
  if (data[0] !== 0x02 || length < 6 || length > data.length) return null;
  if (data[length - 1] !== 0xfd || data[length - 2] !== checksum(data, length - 2)) return null;
  return { seq: data[2] | (data[3] << 8), payload: data.slice(4, length - 2) };
};

const hexString = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

/**
 * The UID from a FIND_CARD response as hex, or null when no card is present.
 *
 *   found:   D5 4B 01 <Tg> <SENS_RES 2> <SEL_RES> <UID length> <UID…> [ATS…] 90 00
 *   nothing: D5 4B 63 00
 */
export const uidFromFindCard = (payload: Uint8Array): string | null => {
  const n = payload.length;
  if (payload[0] !== 0xd5 || payload[1] !== 0x4b || payload[2] < 1) return null;
  if (payload[n - 2] !== 0x90 || payload[n - 1] !== 0x00) return null;
  const uidLength = payload[7];
  if (!uidLength || 8 + uidLength > n - 2) return null;
  return hexString(payload.slice(8, 8 + uidLength));
};
