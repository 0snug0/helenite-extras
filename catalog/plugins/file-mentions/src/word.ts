// The `@` word the cursor is in.

export interface Mention {
  /** Where the `@` is, and where the word ends, in the text given. */
  from: number;
  to: number;
  /** What follows the `@`. */
  query: string;
}

/** The rest of a word the cursor is inside of, without the punctuation that ends it. */
const REST = /^[\p{L}\p{N}_/-]*(?:\.[\p{L}\p{N}_/-]+)*/u;

/** The `@` word at `caret` in a line: at its start or after a space, so an email address has none. */
export function mentionAt(line: string, caret: number): Mention | null {
  const before = /(?:^|\s)@(\S*)$/.exec(line.slice(0, caret));
  if (!before) return null;
  const typed = before[1]!;
  const rest = REST.exec(line.slice(caret))![0];
  return { from: caret - typed.length - 1, to: caret + rest.length, query: typed + rest };
}
