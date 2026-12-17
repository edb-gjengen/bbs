import React from "react";

import { DIGITS, KEYBOARD, keepFocus } from "../utils/keyboard";
import styles from "./OnScreenKeyboard.module.css";

type OnScreenKeyboardProps = {
  /** Gets a function from the text as it is to the text after the key. */
  onType: (change: (current: string) => string) => void;
  /** Adds a letter, and decides whether it is a capital. */
  typeLetter: (text: string, letter: string) => string;
  digits?: boolean;
};

/** For the kasse, where the machine has no keyboard of its own on the screen. */
export const OnScreenKeyboard = ({ onType, typeLetter, digits }: OnScreenKeyboardProps): React.JSX.Element => {
  const letterKey = (letter: string) => (
    <button type="button" key={letter} onClick={() => onType((current) => typeLetter(current, letter))}>
      {letter}
    </button>
  );

  return (
    <div className={styles.keyboard} onMouseDown={keepFocus}>
      {digits && <div className={styles.row}>{DIGITS.map(letterKey)}</div>}
      {KEYBOARD.map((row, index) => (
        <div key={row[0]} className={styles.row}>
          {row.map(letterKey)}
          {index === KEYBOARD.length - 1 && (
            <button
              type="button"
              className={styles.wide}
              onClick={() => onType((current) => current.slice(0, -1))}
              aria-label="Slett siste tegn"
            >
              ⌫
            </button>
          )}
        </div>
      ))}
      <button type="button" className={styles.space} onClick={() => onType((current) => `${current} `)}>
        Mellomrom
      </button>
    </div>
  );
};
