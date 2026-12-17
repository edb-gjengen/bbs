/** The Norwegian keyboard, for a touchscreen without one. */
export const KEYBOARD = ["QWERTYUIOPÅ", "ASDFGHJKLØÆ", "ZXCVBNM-"].map((row) => [...row]);

export const DIGITS = [..."1234567890"];

/** The name with one more letter, with a capital where a name starts. */
export const typeLetter = (name: string, letter: string) =>
  name + (/(^|[\s-])$/.test(name) ? letter.toLocaleUpperCase("nb") : letter.toLocaleLowerCase("nb"));

/** The text with one more letter, with a capital only at the start. */
export const typeSentence = (text: string, letter: string) =>
  text + (text.trim() ? letter.toLocaleLowerCase("nb") : letter.toLocaleUpperCase("nb"));

/** Keeps the cursor in the field, also for a keyboard that is plugged in. */
export const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();
