import { useRef } from "react";

// Not crypto.randomUUID(), which browsers only have on https and localhost
const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** The second click of a double click comes sooner than this, the next thing to register later. */
const DOUBLE_CLICK_MS = 1000;

/**
 * An ID for what is being registered, the same for every try. When no answer came the server may still have
 * registered it, and knows by the ID not to do it again. Call `renew` when the next thing starts.
 */
export const useRequestId = () => {
  const id = useRef<string>(undefined);
  const renewedAt = useRef(-Infinity);
  return {
    current: () => (id.current ??= newId()),
    renew: () => {
      id.current = undefined;
      renewedAt.current = performance.now();
    },
    /** Whether a click now belongs to what was just registered. Acting on it would hide that it went well. */
    justRenewed: () => performance.now() - renewedAt.current < DOUBLE_CLICK_MS,
  };
};
