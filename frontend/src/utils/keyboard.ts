/** The Norwegian keyboard, for a touchscreen without one. */
export const KEYBOARD = ["QWERTYUIOPÅ", "ASDFGHJKLØÆ", "ZXCVBNM-"].map((row) => [...row]);

/** The name with one more letter, with a capital where a name starts. */
export const typeLetter = (name: string, letter: string) =>
  name + (/(^|[\s-])$/.test(name) ? letter.toLocaleUpperCase("nb") : letter.toLocaleLowerCase("nb"));

export type FieldKind = "text" | "email" | "decimal" | "integer";

const TEXT_TYPES = ["text", "search", "url", "tel", "password"];

/** Which keys a field needs, or null when it isn't typed in (a checkbox, a date, a file). */
export const fieldKind = (field: {
  tagName: string;
  type?: string;
  inputMode?: string;
  readOnly?: boolean;
  disabled?: boolean;
}): FieldKind | null => {
  if (field.readOnly || field.disabled) return null;
  if (field.tagName === "TEXTAREA") return "text";
  if (field.tagName !== "INPUT") return null;
  if (field.type === "number") return "integer";
  if (field.type === "email") return "email";
  if (!TEXT_TYPES.includes(field.type ?? "")) return null;
  return field.inputMode === "decimal" ? "decimal" : "text";
};

/** Keeps the cursor in the field, also for a keyboard that is plugged in. */
export const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault();
