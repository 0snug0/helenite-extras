// The text that goes into the note, and where. No app.

/** The links, each on a line of its own, with the cursor left on the line after. `lineBefore`: what is left of the cursor. */
export function block(links: string[], lineBefore: string): string {
  return `${lineBefore.trim() ? '\n' : ''}${links.join('\n')}\n`;
}

/**
 * The note's new text when it is no longer open where the picture was pasted: at the same place if the note has not changed
 * since, else at its end.
 */
export function insertInto(data: string, before: string, from: number, to: number, links: string[]): string {
  const unchanged = data === before;
  const start = unchanged ? from : data.length;
  const end = unchanged ? to : data.length;
  const lineBefore = data.slice(data.lastIndexOf('\n', start - 1) + 1, start);
  return data.slice(0, start) + block(links, start ? lineBefore : '') + data.slice(end);
}
