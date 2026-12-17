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

/** A line of the order: `sum` is its full price, `bonger` how many of its units are paid by bong. */
export type DisplayLine = { name: string; amount: number; bonger: number; sum: number };

/** The API's PaymentMethod; declared here so the tests needn't load the generated types. */
export type PaidWith = "SALDO" | "KONTANT" | "VIPPS" | "BONG";

export type DisplayState =
  | { kind: "idle" }
  | {
      kind: "sale";
      buyer: DisplayBuyer | null;
      external: boolean;
      lines: DisplayLine[];
      /** The lines' full price, what bonger cover of it, and the rest. */
      total: number;
      bongSum: number;
      toPay: number;
    }
  /**
   * Waiting for cash or Vipps; `received` is the cash handed over, once the kasse has entered it, and `vippsTo` whose
   * Vipps to pay, once the kasse has chosen it.
   */
  | {
      kind: "pay";
      buyer: DisplayBuyer | null;
      method: "KONTANT" | "VIPPS";
      amount: number;
      received: number | null;
      vippsTo?: string | null;
    }
  /** `vippsTo` is whose Vipps to pay the deposit to, once the kasse has chosen Vipps and the person. */
  | { kind: "deposit"; buyer: DisplayBuyer | null; amount: number; vippsTo?: string | null }
  /** After a purchase; the buyer's balance is the new one. `change` is cash to give back. */
  | { kind: "sold"; buyer: DisplayBuyer | null; total: number; paidWith: PaidWith; change: number | null }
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
