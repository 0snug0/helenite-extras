// Which of the project's notes an online app may touch: the app's `vault.read` and `vault.write` patterns, as one regular
// expression that means the same here, in the web page and in the provider's access rules (RE2, whole-string match).

export class PatternError extends Error {}

/** A pattern (`**`, `*`, `?`, `{a,b}`, `[abc]`) as the source of a regular expression. */
function globSource(glob: string): string {
  if (/^!|[@!+?*]\(/.test(glob)) throw new PatternError(`The pattern "${glob}" cannot be checked online. Use a plain one, such as Chores/**.`);
  let out = '';
  let braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === '*' && glob[i + 1] === '*' && (i === 0 || glob[i - 1] === '/') && (i + 2 === glob.length || glob[i + 2] === '/')) {
      if (i + 2 === glob.length) {
        out += '.*';
        i += 1;
      } else {
        out += '(?:[^/]*/)*';
        i += 2;
      }
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else if (c === '{') {
      braces++;
      out += '(?:';
    } else if (c === '}' && braces) {
      braces--;
      out += ')';
    } else if (c === ',' && braces) out += '|';
    else if (c === '[' && glob.indexOf(']', i + 2) > i) {
      const end = glob.indexOf(']', i + 2);
      const inside = glob.slice(i + 1, end);
      if (!/^!?[\w\- ]+$/.test(inside)) throw new PatternError(`The pattern "${glob}" cannot be checked online. Use a plain one, such as Chores/**.`);
      out += `[${inside.replace(/^!/, '^/')}]`;
      i = end;
    } else out += c.replace(/[.+^$()|[\]{}\\*?]/, '\\$&');
  }
  if (braces) throw new PatternError(`The pattern "${glob}" has a { that is never closed.`);
  return out;
}

/** Matches no note path: none starts with a slash. */
const NOTHING = '/';

/** One expression for a list of patterns. An empty list matches nothing. */
export function patternSource(globs: readonly string[]): string {
  return globs.length ? `(?:${globs.map((g) => globSource(g.trim().replace(/^\.\//, ''))).join('|')})` : NOTHING;
}

/** Files that steer Helenite or an agent: nobody online may write one, whatever the app's patterns say. */
const STEERS = /(^|\/)(app|claude|agents|gemini|skill)\.md$/i;

/** A Markdown note by a plain path: no config folder, dot file, `..` or name that looks like a secret. */
export function isNotePath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length <= 700 &&
    /\.md$/.test(path) &&
    !/[\\\r\n\0]/.test(path) &&
    !/\.creds/.test(path) &&
    path.split('/').every((s) => s !== '' && !s.startsWith('.'))
  );
}

const compiled = new Map<string, RegExp>();
function whole(source: string): RegExp {
  let re = compiled.get(source);
  if (!re) compiled.set(source, (re = new RegExp(`^(?:${source})$`)));
  return re;
}

export const mayRead = (source: string, path: string): boolean => isNotePath(path) && whole(source).test(path);
export const mayWrite = (source: string, path: string): boolean => mayRead(source, path) && !STEERS.test(path);

/** For `api.vault.list` and `notes.query`, whose pattern the app gives while it runs. */
export function matchesGlob(glob: string, path: string): boolean {
  return whole(patternSource([glob])).test(path);
}

/** A path as an app may write it: `./`, `a/../b` and backslashes resolved. */
export function normalize(path: unknown): string {
  const out: string[] = [];
  for (const part of String(path).replace(/\\/g, '/').split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}
