// Finds ticket ids in a run of text. Pure: what counts as a ticket is the caller's to say.

export interface Found {
  start: number;
  end: number;
  id: string;
}

/** A project's name in capitals (it may hold hyphens), then the ticket's number. */
const ID = /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-[0-9]+/g;
/** Before an id, these make it part of a longer word, a path or an address. */
const BEFORE = /[\p{L}\p{N}_\-/\\.@#=&?%+~]$/u;
/** After it: more word or path, or a dot that leads on, as in a file name. */
const AFTER = /^(?:[\p{L}\p{N}_\-/\\@]|\.[\p{L}\p{N}_])/u;
const ADDRESS = /:\/\/|^\W*www\./i;

/** The whole ids in `text` that `exists` accepts, in order. */
export function findIds(text: string, exists: (id: string) => boolean): Found[] {
  const found: Found[] = [];
  for (const m of text.matchAll(ID)) {
    const start = m.index;
    const end = start + m[0].length;
    if (!exists(m[0]) || BEFORE.test(text.slice(Math.max(0, start - 2), start)) || AFTER.test(text.slice(end, end + 3))) continue;
    // The run without spaces that holds the id: an address anywhere in it takes the id with it.
    const from = text.slice(0, start).search(/\S*$/);
    const to = end + /^\S*/.exec(text.slice(end))![0].length;
    if (ADDRESS.test(text.slice(from, to))) continue;
    found.push({ start, end, id: m[0] });
  }
  return found;
}
