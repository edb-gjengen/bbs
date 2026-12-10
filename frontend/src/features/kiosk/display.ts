/**
 * What the customer display shows. The kasse window sends it over a BroadcastChannel; both windows must run
 * in the same browser profile on the same computer.
 */

export const DISPLAY_CHANNEL = "bbs.kundeskjerm";

/** How long a thank-you after a purchase or deposit stays up when the kasse goes idle. */
export const THANKS_MS = 6000;
/** How long it stays up at least, even when the next customer (or the same one, after a deposit) is served. */
export const MIN_THANKS_MS = 3000;

export type DisplayBuyer = {
  firstName: string;
  fullName: string;
  /** Null for Ekstern, who has no balance. */
  balance: number | null;
};

export type DisplayLine = { name: string; amount: number; sum: number };

export type DisplayState =
  | { kind: "idle" }
  | { kind: "sale"; buyer: DisplayBuyer | null; external: boolean; lines: DisplayLine[]; total: number }
  | { kind: "deposit"; buyer: DisplayBuyer | null; amount: number }
  /** After a purchase; the buyer's balance is the new one. */
  | { kind: "sold"; buyer: DisplayBuyer | null; total: number }
  /** After a deposit; the buyer's balance is the new one. */
  | { kind: "deposited"; buyer: DisplayBuyer; amount: number };

export type DisplayMessage =
  | { type: "state"; state: DisplayState }
  /** Sent by a display that just opened, so the kasse sends what to show. */
  | { type: "hello" }
  /** Sent by the kasse when it closes. */
  | { type: "bye" };

export const IDLE: DisplayState = { kind: "idle" };

export type Shown = {
  state: DisplayState;
  /** Until when a thank-you stays up while someone is being served. */
  minUntil: number;
  /** Until when a thank-you stays up while the kasse is idle. */
  holdUntil: number;
  /** The kasse's latest state, shown once the thank-you is over. */
  next: DisplayState;
};

export const START: Shown = { state: IDLE, minUntil: 0, holdUntil: 0, next: IDLE };

const isThanks = (state: DisplayState) => state.kind === "sold" || state.kind === "deposited";

/** Whether the kasse is serving someone, as opposed to idle or an empty sale. */
const isBusy = (state: DisplayState) =>
  state.kind === "sale" ? state.buyer !== null || state.lines.length > 0 : state.kind !== "idle";

/** When the thank-you on screen should give way to the kasse's latest state, or null if none is up. */
export const thanksEnd = (shown: Shown): number | null =>
  isThanks(shown.state) ? (isBusy(shown.next) ? shown.minUntil : shown.holdUntil) : null;

/**
 * What to show at `now`, after the kasse sends `incoming` (if anything). A thank-you stays up for at least
 * MIN_THANKS_MS, and for THANKS_MS if the kasse has nothing else to show.
 */
export const nextShown = (shown: Shown, incoming: DisplayState | null, now: number): Shown => {
  if (incoming && isThanks(incoming)) {
    return { state: incoming, minUntil: now + MIN_THANKS_MS, holdUntil: now + THANKS_MS, next: IDLE };
  }
  const next = incoming ?? shown.next;
  const end = thanksEnd({ ...shown, next });
  if (end !== null && now < end) return { ...shown, next };
  return { state: next, minUntil: 0, holdUntil: 0, next };
};
