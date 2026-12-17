import React from "react";

import { KEYBOARD, keepFocus } from "../utils/keyboard";
import styles from "./OnScreenKeyboard.module.css";

type OnScreenKeyboardProps = {
  /** Gets a function from the text as it is to the text after the key. */
  onType: (change: (current: string) => string) => void;
  /** Adds a letter, and decides whether it is a capital. */
  typeLetter: (text: string, letter: string) => string;
};

/** For a dialog in the kasse, which shows its keyboard all the time. The other pages have DockedKeyboard. */
export const OnScreenKeyboard = ({ onType, typeLetter }: OnScreenKeyboardProps): React.JSX.Element => {
  const letterKey = (letter: string) => (
    <button type="button" key={letter} onClick={() => onType((current) => typeLetter(current, letter))}>
      {letter}
    </button>
  );

  return (
    <div className={styles.keyboard} onMouseDown={keepFocus}>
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
