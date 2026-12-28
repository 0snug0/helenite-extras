// Cuts a pull request's text into the part of each listed file. Pure: no Obsidian or Helenite imports.
import type { PullFile } from './parse';

export type FilePart =
  /** The file's own lines of the diff, and its old name when it was renamed. */
  | { is: 'text'; diff: string; from?: string }
  /** A file git does not show as lines, such as a picture. */
  | { is: 'binary' }
  /** The text was cut off before the file's end. */
  | { is: 'cut' };

const BINARY = /^(Binary files .* differ|GIT binary patch)\r?$/m;

const ESCAPES: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 };

/** A name as git writes it: quoted with C escapes (bytes of UTF-8 in octal) when it holds unusual characters. */
export function unquote(name: string): string {
  if (name.length < 2 || !name.startsWith('"') || !name.endsWith('"')) return name;
  const bytes: number[] = [];
  const encode = new TextEncoder();
  for (const m of name.slice(1, -1).matchAll(/\\([0-7]{3})|\\(.)|([^\\]+)/g)) {
    if (m[1]) bytes.push(parseInt(m[1], 8));
    else if (m[2]) bytes.push(ESCAPES[m[2]] ?? m[2].charCodeAt(0));
    else bytes.push(...encode.encode(m[3]));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** The name on a `---` or `+++` line, without its `a/` or `b/`; null for /dev/null. A name with a space ends in a tab. */
function sideName(rest: string): string | null {
  const name = unquote(rest.replace(/\t.*$/, '').replace(/\r$/, ''));
  return name === '/dev/null' ? null : name.replace(/^[ab]\//, '');
}

/** The names a section's head gives: the file's name now, and the one before a rename. */
function namesOf(section: string, listed: ReadonlySet<string>): { path: string; from?: string } {
  // Only the head, up to the first hunk: a line of the file can look like any of these.
  const at = section.indexOf('\n@@ ');
  const head = at < 0 ? section : section.slice(0, at);
  const line = (start: string) => new RegExp(`^${start} (.*?)\\r?$`, 'm').exec(head)?.[1];
  const renamed = line('rename to') ?? line('copy to');
  if (renamed !== undefined) {
    const from = line('rename from');
    return { path: unquote(renamed), from: from === undefined ? undefined : unquote(from) };
  }
  const now = line('\\+\\+\\+');
  const was = line('---');
  const side = (now === undefined ? null : sideName(now)) ?? (was === undefined ? null : sideName(was));
  if (side !== null) return { path: side };
  // No such lines (not text, an empty file, a mode change): only `diff --git a/x b/x` names it.
  const both = /^diff --git (.*?)\r?(?:\n|$)/.exec(head)?.[1] ?? '';
  const quoted = / ("b\/(?:[^"\\]|\\.)*")$/.exec(both)?.[1];
  if (quoted) return { path: unquote(quoted).slice(2) };
  // Names may hold " b/", so the longest listed name the line ends with is the one.
  let path = '';
  for (const p of listed) if (p.length > path.length && both.endsWith(` b/${p}`)) path = p;
  return { path };
}

/** Each listed file's part of the diff, by its path. A file the text does not hold is left out, or "cut" when it was cut off. */
export function cutDiff(diff: string, files: readonly PullFile[], truncated: boolean): Map<string, FilePart> {
  const listed = new Set(files.map((f) => f.path));
  const sections = diff.split(/^(?=diff --git )/m).filter((s) => s.startsWith('diff --git '));
  // Where the text was cut off, its last section is not whole, however it ends.
  if (truncated) sections.pop();
  const parts = new Map<string, FilePart>();
  for (const section of sections) {
    const { path, from } = namesOf(section, listed);
    if (!listed.has(path)) continue;
    const at = section.indexOf('\n@@ ');
    const binary = BINARY.test(at < 0 ? section : section.slice(0, at));
    parts.set(path, binary ? { is: 'binary' } : { is: 'text', diff: section, from });
  }
  if (truncated) for (const f of files) if (!parts.has(f.path)) parts.set(f.path, { is: 'cut' });
  return parts;
}
