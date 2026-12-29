// Which session changed a note: the one whose tool call names it and was running at that time. Pure.
// A wrong name is worse than none, so whatever is unclear counts as no match.
import { homedir } from 'node:os';
import { isAbsolute, normalize, relative, resolve } from 'node:path';

/** A call that could have written a file. */
export interface Call {
  session: string;
  /** The file an edit tool was given, or the command a shell was. */
  file?: string;
  command?: string;
  /** The folder the shell was in. */
  cwd?: string;
  from: number;
  /** Absent while it runs. */
  to?: number;
}

const same = (path: string) => normalize(path).normalize('NFC');

/** Every way a shell may write a path: as it is, inside quotes, or with its odd characters escaped. */
const written = (path: string) => [...new Set([path, path.replace(/[\s!"#$&'()*;<>?[\\\]^`{|}]/g, '\\$&')])];

/** Inside quotes that were opened earlier on the line. */
function quoted(line: string): boolean {
  const marks = line.replace(/\\./g, '').replace(/[^"']/g, '');
  return marks.replace(/[^"]/g, '').length % 2 === 1 || marks.replace(/[^']/g, '').length % 2 === 1;
}

/** Where `path` stands in the text as a whole path, not as the end or the start of a longer one. */
function* found(text: string, path: string): Generator<number> {
  for (let i = text.indexOf(path); i >= 0; i = text.indexOf(path, i + 1)) {
    const before = text[i - 1] ?? '\n';
    const after = text[i + path.length] ?? '\n';
    if (!/[\s"'`=<>([{,;|&]/.test(before) || !/[\s"'`<>)\]},;|&:]/.test(after)) continue;
    const quote = /["'`]/.test(before);
    // `"My note.md"` is not note.md, and `"note.md copy"` is not either.
    if (/\s/.test(path) && !path.includes('\\') && !quote) continue;
    if (before === ' ' && (text[i - 2] === '\\' || quoted(text.slice(text.lastIndexOf('\n', i - 1) + 1, i)))) continue;
    if (quote && after === ' ') continue;
    yield i;
  }
}

const CD = /(?:^|[;&|\n({])\s*(?:cd|pushd)(?:[ \t]+(?:--[ \t]+)?("[^"\n]*"|'[^'\n]*'|(?:\\.|[^\s;&|()])+))?/g;

/** The folder a `cd` goes to, or undefined when only the shell knows. */
function goes(to: string | undefined, from: string | undefined): string | undefined {
  if (!to) return homedir();
  const single = to.startsWith("'");
  const path = (/^["']/.test(to) ? to.slice(1, -1) : to.replace(/\\(.)/g, '$1')).replace(single ? /$^/ : /^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, homedir());
  if (!path || path.startsWith('-') || (!single && /[$`*?]/.test(path))) return undefined;
  return isAbsolute(path) ? path : from && resolve(from, path);
}

/** True when a shell command names the note, by its full path or by its path from the folder the shell is in there. */
export function names(command: string, note: string, cwd?: string): boolean {
  const text = command.normalize('NFC');
  const path = same(note);
  const home = same(homedir());
  const heads = path.startsWith(`${home}/`) ? ['~', '$HOME', '${HOME}'] : [];
  const full = [...written(path), ...heads.flatMap((h) => written(path.slice(home.length)).map((rest) => h + rest))];
  for (const w of full) for (const _ of found(text, w)) return true;

  const moves = [...text.matchAll(CD)];
  let folder = cwd;
  for (let i = -1; i < moves.length; i++) {
    if (i >= 0) folder = goes(moves[i]![1], folder);
    if (!folder) continue;
    const start = i < 0 ? 0 : moves[i]!.index + moves[i]![0].length;
    const end = moves[i + 1]?.index ?? text.length;
    const rel = relative(same(folder), path);
    for (const w of [...written(rel), ...written(`./${rel}`)]) {
      for (const at of found(text, w)) {
        if (at < start || at >= end) continue;
        // `git -C elsewhere add note.md`: the path is read from another folder.
        const part = text.slice(0, at).split(/[;&|\n]/).pop()!;
        if (!/\s(?:-C|--directory|--work-tree|--cwd|--prefix)[\s=]/.test(part)) return true;
      }
    }
  }
  return false;
}

const touches = (call: Call, note: string) => (call.file !== undefined ? same(call.file) === same(note) : !!call.command && names(call.command, note, call.cwd));

/**
 * The one session that could have changed the note at that time, or null for none and for more than one. `note` is its
 * full path, or each of them when a folder on the way is a link.
 */
export function sessionAt(note: string | readonly string[], time: number, calls: readonly Call[]): string | null {
  const paths = typeof note === 'string' ? [note] : note;
  // The transcript keeps whole milliseconds.
  const at = Math.floor(time);
  const ids = new Set(calls.filter((c) => c.from <= at && at <= (c.to ?? Infinity) && paths.some((p) => touches(c, p))).map((c) => c.session));
  return ids.size === 1 ? [...ids][0]! : null;
}
