// Adds a day's finished tickets to a note's text. It only inserts lines: what is there stays as it is.
export interface NoteGroup {
  project: string;
  tickets: { id: string; title: string }[];
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when the text names the ticket. TRIPS-3 is not named by TRIPS-31. */
export const names = (text: string, id: string): boolean => new RegExp(`(?<![A-Za-z0-9_-])${escapeRe(id)}(?![A-Za-z0-9_-])`).test(text);

/** One line of plain text: a title must not make a link, a tag, a comment or HTML in your note. */
const plain = (s: string): string =>
  s.replace(/\s+/g, ' ').trim().replace(/[[<]|%(?=%)/g, '\\$&').replace(/(^|\s)#(?=\S)/g, '$1\\#');

const HEADING = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;

/** The level of each line that is a heading outside frontmatter and code fences, and 0 for the others. */
function headings(lines: string[]): { level: number; text: string }[] {
  let fence = '';
  let frontmatter = lines[0]?.trimEnd() === '---';
  return lines.map((raw, i) => {
    const none = { level: 0, text: '' };
    const line = raw.trimEnd();
    if (frontmatter) {
      if (i > 0 && line === '---') frontmatter = false;
      return none;
    }
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = '';
      return none;
    }
    if (mark) {
      fence = mark;
      return none;
    }
    const h = HEADING.exec(line);
    return h ? { level: h[1]!.length, text: h[2]! } : none;
  });
}

/** After the last line of `[from, to)` that has something on it. */
function lastFilled(lines: string[], from: number, to: number): number {
  let end = to;
  while (end > from && !lines[end - 1]!.trim()) end--;
  return end;
}

export function addFinished(text: string, groups: readonly NoteGroup[]): { text: string; added: number } {
  const seen = new Set<string>();
  const fresh = groups
    .map((g) => ({ project: plain(g.project), tickets: g.tickets.filter((t) => !seen.has(t.id) && (seen.add(t.id), !names(text, t.id))) }))
    .filter((g) => g.tickets.length);
  const added = fresh.reduce((n, g) => n + g.tickets.length, 0);
  if (!added) return { text, added };

  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text ? text.split(/\r?\n/) : [];
  const heads = headings(lines);
  const at = heads.findIndex((h) => h.level > 0 && h.text.toLowerCase() === 'finished');
  const item = (t: { id: string; title: string }, indent: string): string => `${indent}- ${t.id} ${plain(t.title)}`.trimEnd();
  const block = (g: NoteGroup): string[] => [`- **${g.project}**`, ...g.tickets.map((t) => item(t, '\t'))];

  if (at < 0) {
    const end = lastFilled(lines, 0, lines.length);
    const section = [...(end ? [''] : []), '## Finished', '', ...fresh.flatMap(block)];
    lines.splice(end, lines.length - end, ...section, '');
    return { text: lines.join(eol), added };
  }

  let end = heads.findIndex((h, i) => i > at && h.level > 0 && h.level <= heads[at]!.level);
  if (end < 0) end = lines.length;
  const rest: NoteGroup[] = [];
  for (const g of fresh) {
    const from = lines.findIndex((l, i) => i > at && i < end && l.trimEnd() === `- **${g.project}**`);
    if (from < 0) {
      rest.push(g);
      continue;
    }
    let to = from + 1;
    while (to < end && /^[ \t]+\S/.test(lines[to]!)) to++;
    const indent = to > from + 1 ? /^[ \t]+/.exec(lines[from + 1]!)![0] : '\t';
    const items = g.tickets.map((t) => item(t, indent));
    lines.splice(to, 0, ...items);
    end += items.length;
  }
  if (rest.length) {
    const tail = lastFilled(lines, at + 1, end);
    const gap = tail === at + 1 ? [''] : [];
    const after = tail === end && end < lines.length ? [''] : [];
    lines.splice(tail, 0, ...gap, ...rest.flatMap(block), ...after);
  }
  return { text: lines.join(eol), added };
}
