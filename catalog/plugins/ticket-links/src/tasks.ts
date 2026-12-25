// The checklist lines of a note's source: which are open, what a ticket about one says, and where its id is written.
// Pure: strings in, strings out.

/** A line as it was drawn: its number, and the note's lines at that time. */
export interface TaskLine {
  index: number;
  lines: readonly string[];
}

const OPEN = /^[\s>]*(?:[-*+]|\d+[.)])\s+\[ \]\s+(?=\S)/;
/** A line's text, then the parts that stay last on it: a block id (`^abc`) and any space, which can be a line break. */
const PARTS = /^([^]*?)(\s+\^[A-Za-z0-9-]+)?(\s*)$/;
const QUOTE = /^(?:\s*>)*/;

const parts = (line: string): [text: string, block: string, space: string] => {
  const m = PARTS.exec(line)!;
  return [m[1], m[2] ?? '', m[3]];
};

/** The text of an open checklist line, without its box and block id; null when it is not one, or is empty. */
export function openText(line: string | undefined): string | null {
  const box = OPEN.exec(line ?? '');
  if (!box) return null;
  const text = parts(` ${line!.slice(box[0].length)}`)[0].trim();
  return text || null;
}

/** How far a line is indented, inside a quote or callout too, and what stands there. A tab counts as four. */
function indented(line: string): { indent: number; text: string } {
  const inner = line.slice(QUOTE.exec(line)![0].length);
  const text = inner.trimStart();
  return { indent: inner.slice(0, inner.length - text.length).replace(/\t/g, '    ').length, text: text.trimEnd() };
}

/** The lines that belong to the item: those indented further than it, moved out to the left edge. */
export function subPoints({ index, lines }: TaskLine): string {
  const own = indented(lines[index]).indent;
  const under: { indent: number; text: string }[] = [];
  for (const line of lines.slice(index + 1)) {
    const at = indented(line);
    if (at.text && at.indent <= own) break;
    under.push(at);
  }
  const least = Math.min(...under.filter((l) => l.text).map((l) => l.indent));
  return under.map((l) => (l.text ? ' '.repeat(l.indent - least) + l.text : '')).join('\n').trim();
}

/** What New ticket opens with. The line leads, because the first line becomes the title. */
export function ticketPrompt(at: TaskLine, path: string, heading?: string): string {
  const from = `From the checklist in \`${path}\`${heading ? `, under "${heading}"` : ''}.`;
  return [openText(at.lines[at.index]), subPoints(at), from].filter(Boolean).join('\n\n');
}

/**
 * Where the line is in the note now: at its old place if its text is unchanged, else on the only line with that text,
 * else nowhere (-1). With equal lines the old place counts only while the note has as many lines as before: after an
 * insertion another of them may stand there.
 */
export function locate(now: readonly string[], { index, lines }: TaskLine): number {
  const text = lines[index];
  const same: number[] = [];
  now.forEach((line, i) => line === text && same.push(i));
  if (same.length === 1) return same[0];
  return same.includes(index) && now.length === lines.length ? index : -1;
}

/** The note with the ids at the end of the line, before its block id; null when the line is not to be found. */
export function writeIds(note: string, at: TaskLine, ids: readonly string[]): string | null {
  const now = note.split('\n');
  const index = locate(now, at);
  if (index < 0) return null;
  const [text, block, space] = parts(now[index]);
  now[index] = `${text} ${ids.join(', ')}${block}${space}`;
  return now.join('\n');
}
