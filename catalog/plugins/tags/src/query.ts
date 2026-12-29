// Whether the cursor sits in a `#tag` the list should open for, and which tags it offers. Pure.
import { inCodeBlock, inInlineCode } from '../../link-suggestions/src/trigger';
import type { Tag, TagIndex } from './index';

export interface TagQuery {
  /** Column of the `#`. */
  start: number;
  /** What is typed after it, up to the cursor. */
  text: string;
}

export const TAG_CHAR = /[\p{L}\p{M}\p{N}_\-/]/u;

export function tagQuery(getLine: (n: number) => string, line: number, ch: number): TagQuery | null {
  const before = getLine(line).slice(0, ch);
  // At the start of a line or after a space: not a heading (`# `), not `[[Note#`, not the end of a web address.
  const m = /(?:^|\s)#([\p{L}\p{M}\p{N}_\-/]+)$/u.exec(before);
  if (!m || !/\p{L}/u.test(m[1]!)) return null;
  const start = before.length - m[1]!.length - 1;
  const head = before.slice(0, start);
  // A link still open: a name with a space before `#`.
  if (head.lastIndexOf('[[') > head.lastIndexOf(']]') || /\]\([^)]*$/.test(head)) return null;
  if (inInlineCode(head) || inCodeBlock(getLine, line) || inProperties(getLine, line)) return null;
  return { start, text: m[1]! };
}

function inProperties(getLine: (n: number) => string, line: number): boolean {
  if (getLine(0).trimEnd() !== '---') return false;
  for (let n = 1; n <= line; n++) if (getLine(n).trimEnd() === '---') return false;
  return true;
}

/**
 * The tags in use that match, the one typed in full first, then by how they begin and how often they are used. A tag
 * found only where the cursor is, is the one being typed. Nothing when all there is to offer is what is typed.
 */
export function matchTags(index: TagIndex, text: string, at: { path: string; line: number }): Tag[] {
  const want = text.toLowerCase();
  const rank = (key: string) => (key === want ? 0 : key.startsWith(want) ? 1 : key.includes(`/${want}`) ? 2 : key.includes(want) ? 3 : -1);
  const typing = (tag: Tag) => tag.notes.every((n) => n.path === at.path && n.lines.length === 1 && n.lines[0] === at.line);
  const found = [...index.values()]
    .filter((tag) => rank(tag.key) >= 0 && !typing(tag))
    .sort((a, b) => rank(a.key) - rank(b.key) || b.notes.length - a.notes.length || a.key.localeCompare(b.key));
  return found.length === 1 && found[0]!.key === want ? [] : found;
}
