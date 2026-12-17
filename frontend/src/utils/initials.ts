/** Up to two characters that stand for something without a picture. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

/** The first letters of the first and last name, whatever is in between. */
export const personInitials = ({ firstName, lastName }: { firstName: string; lastName: string }) =>
  initials(firstName).slice(0, 1) + initials(lastName).slice(0, 1);

/** A colour of its own for each name, so those without a picture are told apart at a glance. */
export const hue = (name: string) => [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
