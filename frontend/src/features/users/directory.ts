export type Person = { id: string; firstName: string; lastName: string };

const collator = new Intl.Collator("nb", { sensitivity: "base" });

export const fullName = ({ firstName, lastName }: Person) => `${firstName} ${lastName}`.trim();

/** The heading to find a name under: É is with E, but Æ, Ø and Å are letters of their own. */
const letterOf = (name: string) => {
  const first = name.normalize("NFC").charAt(0).toLocaleUpperCase("nb");
  if ("ÆØÅ".includes(first)) return first || "#";
  const plain = first.normalize("NFD").charAt(0);
  return /\p{L}/u.test(plain) ? plain : "#";
};

/** Everyone by first name, under the letter it starts with. */
export const byLetter = <T extends Person>(people: readonly T[]): { letter: string; people: T[] }[] => {
  const groups = new Map<string, T[]>();
  for (const person of people) {
    const letter = letterOf(fullName(person));
    groups.set(letter, [...(groups.get(letter) ?? []), person]);
  }
  return [...groups]
    .sort(([a], [b]) => collator.compare(a, b))
    .map(([letter, group]) => ({
      letter,
      people: group.sort((a, b) => collator.compare(fullName(a), fullName(b))),
    }));
};
