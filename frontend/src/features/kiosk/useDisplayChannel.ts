import { useEffect, useRef, useState } from "react";

import { DISPLAY_CHANNEL, IDLE, START, nextShown, thanksEnd } from "./display";
import type { DisplayMessage, DisplayState, Shown } from "./display";

const openChannel = () => ("BroadcastChannel" in window ? new BroadcastChannel(DISPLAY_CHANNEL) : null);

/**
 * Keeps the customer display up to date from the kasse: sends `state` whenever it changes, answers a display
 * that just opened, and returns `announce` for one-off moments such as a thank-you after a purchase.
 */
export const useDisplayPublisher = (state: DisplayState) => {
  const channel = useRef<BroadcastChannel | null>(null);
  const latest = useRef(state);

  useEffect(() => {
    const opened = openChannel();
    channel.current = opened;
    if (!opened) return;
    const send = (message: DisplayMessage) => opened.postMessage(message);
    opened.onmessage = (event: MessageEvent<DisplayMessage>) => {
      if (event.data.type === "hello") send({ type: "state", state: latest.current });
    };
    const onPageHide = () => send({ type: "bye" });
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      send({ type: "bye" });
      opened.close();
      channel.current = null;
    };
  }, []);

  // Compared as JSON, since the kasse builds a new object on every render
  const serialized = JSON.stringify(state);
  useEffect(() => {
    latest.current = JSON.parse(serialized) as DisplayState;
    channel.current?.postMessage({ type: "state", state: latest.current } satisfies DisplayMessage);
  }, [serialized]);

  return (moment: DisplayState) =>
    channel.current?.postMessage({ type: "state", state: moment } satisfies DisplayMessage);
};

/** What the customer display should show, following the kasse window. */
export const useDisplayState = (): DisplayState => {
  const [shown, setShown] = useState<Shown>(START);

  useEffect(() => {
    const channel = openChannel();
    if (!channel) return;
    channel.onmessage = (event: MessageEvent<DisplayMessage>) => {
      const message = event.data;
      if (message.type === "state") setShown((current) => nextShown(current, message.state, Date.now()));
      if (message.type === "bye") setShown((current) => nextShown(current, IDLE, Date.now()));
    };
    channel.postMessage({ type: "hello" } satisfies DisplayMessage);
    return () => channel.close();
  }, []);

  // Ends a thank-you when its time is up
  const end = thanksEnd(shown);
  useEffect(() => {
    if (end === null) return;
    const timer = setTimeout(
      () => setShown((current) => nextShown(current, null, Date.now())),
      Math.max(0, end - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [end]);

  return shown.state;
};
