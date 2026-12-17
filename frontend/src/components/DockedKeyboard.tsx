import clsx from "clsx";
import React, { useEffect, useRef, useState } from "react";

import { FieldKind, KEYBOARD, fieldKind, keepFocus } from "../utils/keyboard";
import styles from "./DockedKeyboard.module.css";

const DIGITS = [..."1234567890"];
const SYMBOLS = ['!"#%&/()=?+', "@'*:;_<>[]€", "$£§|°½"].map((row) => [...row]);
const NUMPAD = ["123", "456", "789"].map((row) => [...row]);

type Field = HTMLInputElement | HTMLTextAreaElement;
type Shift = "off" | "once" | "locked";

const NEXT_SHIFT: Record<Shift, Shift> = { off: "once", once: "locked", locked: "off" };

/** As if typed on a real keyboard: at the cursor, within maxLength, and with the events the forms listen for. */
const insert = (text: string) => document.execCommand("insertText", false, text);
const erase = () => document.execCommand("delete");

const nextField = (field: Field): Field | undefined => {
  const fields = [...(field.form?.querySelectorAll<Field>("input, textarea") ?? [])].filter(fieldKind);
  return fields[fields.indexOf(field) + 1];
};

/**
 * A keyboard at the bottom of the screen, for a touchscreen without one. It comes up when a field is tapped, with
 * only the keys that the field can take, and goes away when something else is.
 */
export const DockedKeyboard = (): React.JSX.Element | null => {
  const [kind, setKind] = useState<FieldKind | null>(null);
  const [field, setField] = useState<Field | null>(null);
  const [shift, setShift] = useState<Shift>("off");
  const [symbols, setSymbols] = useState(false);
  /** How much room the page needs below it. Kept until another page opens, so that nothing moves under a finger. */
  const [room, setRoom] = useState(0);
  const keyboard = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const show = (target: EventTarget | null) => {
      const next = target instanceof Element ? fieldKind(target as Field) : null;
      setKind(next);
      setField(next ? (target as Field) : null);
      setSymbols(false);
      setShift(next === "text" && !(target as Field).value ? "once" : "off");
    };
    const onFocusIn = (event: FocusEvent) => show(event.target);
    const onFocusOut = (event: FocusEvent) => {
      if (!event.relatedTarget) show(null);
    };
    show(document.activeElement);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  useEffect(() => {
    if (!field || !keyboard.current) return;
    const height = keyboard.current.offsetHeight;
    if (room < height) {
      // Runs again when there is room to scroll
      setRoom(height);
      return;
    }
    const { top, bottom } = field.getBoundingClientRect();
    const visible = window.innerHeight - height;
    // In the upper half, so that what comes next shows too
    if (top < 0 || bottom > visible / 2) window.scrollBy({ top: (top + bottom) / 2 - visible / 3 });
  }, [field, room]);

  const type = (text: string) => {
    insert(shift === "off" ? text : text.toLocaleUpperCase("nb"));
    if (shift === "once") setShift("off");
  };

  const key = (text: string) => (
    <button type="button" key={text} onClick={() => type(text)}>
      {shift === "off" ? text : text.toLocaleUpperCase("nb")}
    </button>
  );
  const backspace = (
    <button type="button" className={styles.wide} onClick={erase} aria-label="Slett siste tegn">
      ⌫
    </button>
  );
  const close = (
    <button type="button" className={styles.wide} onClick={() => field?.blur()}>
      Skjul
    </button>
  );

  const next = field && nextField(field);
  const toNext = next && (
    <button type="button" className={styles.wide} onClick={() => next.focus()}>
      Neste
    </button>
  );

  const letters = (
    <>
      <div className={styles.row}>{DIGITS.map(key)}</div>
      {(symbols ? SYMBOLS : KEYBOARD).map((row, index) => (
        <div key={row[0]} className={styles.row}>
          {index === KEYBOARD.length - 1 && !symbols && (
            <button
              type="button"
              className={clsx(styles.wide, { [styles.on]: shift !== "off" })}
              onClick={() => setShift(NEXT_SHIFT[shift])}
              aria-label={shift === "locked" ? "Bare store bokstaver" : "Stor bokstav"}
              aria-pressed={shift !== "off"}
            >
              {shift === "locked" ? "⇪" : "⇧"}
            </button>
          )}
          {row.map((letter) => key(letter.toLocaleLowerCase("nb")))}
          {index === KEYBOARD.length - 1 && backspace}
        </div>
      ))}
      <div className={styles.row}>
        <button type="button" className={styles.wide} onClick={() => setSymbols(!symbols)}>
          {symbols ? "ABC" : "!#&"}
        </button>
        {key(kind === "email" ? "@" : ",")}
        <button type="button" className={styles.space} onClick={() => insert(" ")}>
          Mellomrom
        </button>
        {key(".")}
        {toNext}
        {close}
      </div>
    </>
  );

  const numbers = (
    <div className={styles.numpad}>
      {NUMPAD.map((row, index) => (
        <div key={row[0]} className={styles.row}>
          {row.map(key)}
          {index === 0 && backspace}
          {index === 1 && toNext}
          {index === 2 && close}
        </div>
      ))}
      <div className={styles.row}>
        {key(kind === "decimal" ? "," : "-")}
        {key("0")}
      </div>
    </div>
  );

  return (
    <>
      <div style={{ height: room }} />
      {kind && (
        <div
          ref={keyboard}
          className={styles.keyboard}
          role="group"
          aria-label="Skjermtastatur"
          onMouseDown={keepFocus}
        >
          {kind === "decimal" || kind === "integer" ? numbers : letters}
        </div>
      )}
    </>
  );
};
