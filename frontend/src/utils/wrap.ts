/**
 * Splits text into lines of at most `width` characters, at spaces and after hyphens.
 * A word too long for a line of its own is cut off with "…".
 */
export const wrapText = (text: string, width: number): string[] => {
  const lines: string[] = [];
  let line = "";
  for (const part of text.match(/[^\s-]+-*\s*|-+\s*/g) ?? []) {
    if (line && (line + part).trimEnd().length > width) {
      lines.push(line);
      line = "";
    }
    line += part;
  }
  if (line) lines.push(line);

  return lines
    .map((each) => each.trimEnd())
    .map((each) => (each.length > width ? `${each.slice(0, Math.max(width - 1, 1))}…` : each));
};
