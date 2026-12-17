/** The Norwegian keyboard, for a touchscreen without one. */
export const KEYBOARD = ["QWERTYUIOPÅ", "ASDFGHJKLØÆ", "ZXCVBNM-"].map((row) => [...row]);

/** The name with one more letter, with a capital where a name starts. */
export const typeLetter = (name: string, letter: string) =>
  name + (/(^|[\s-])$/.test(name) ? letter.toLocaleUpperCase("nb") : letter.toLocaleLowerCase("nb"));

/** The last word is the last name, if there is more than one. */
export const splitName = (name: string) => {
  const words = name.trim().split(/\s+/);
  return words.length > 1
    ? { firstName: words.slice(0, -1).join(" "), lastName: words[words.length - 1] }
    : { firstName: words[0], lastName: "" };
};

type Person = { firstName: string; lastName: string };

const nameKey = (firstName: string, lastName: string) =>
  `${firstName} ${lastName}`.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb");

/**
 * Someone who already has this name. Nobody may have the same name as someone else, so that the lists tell
 * people apart; the server refuses it too.
 */
export const namesake = <P extends Person>(people: P[], firstName: string, lastName: string): P | undefined => {
  const name = nameKey(firstName, lastName);
  return name ? people.find((person) => nameKey(person.firstName, person.lastName) === name) : undefined;
};

/** Who may be the one being added, going by how their name starts: they would get a second balance. */
export const alreadyHere = <P extends Person>(people: P[], name: string): P[] => {
  const typed = name.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb");
  if (typed.length < 2) return [];
  return people.filter((person) =>
    `${person.firstName} ${person.lastName}`.trim().toLocaleLowerCase("nb").startsWith(typed),
  );
};
