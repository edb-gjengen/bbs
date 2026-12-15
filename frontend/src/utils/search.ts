/** Lower case and without accents, so "rose" finds "Rosé" */
const simplify = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Whether the text has every word of the search in it, in any order. An empty search matches everything. */
export const matchesSearch = (text: string, search: string): boolean => {
  const simplified = simplify(text);
  return simplify(search)
    .split(/\s+/)
    .every((word) => simplified.includes(word));
};
