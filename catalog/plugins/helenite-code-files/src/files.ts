// Which files the view opens, and what of one can be shown. No app runtime.

/**
 * Code, styles, scripts, logs and plain text. `''` is a name with no ending, such as `Makefile`.
 * What Data files opens (JSON, YAML, TOML, XML, INI) and what the media viewer opens are left to them.
 */
export const EXTENSIONS: string[] = [
  '',
  'ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs',
  'py', 'rb', 'go', 'rs', 'swift', 'java', 'kt', 'kts', 'scala', 'groovy', 'gradle', 'dart',
  'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'm', 'mm', 'cs', 'zig',
  'php', 'pl', 'lua', 'r', 'jl', 'sql', 'hs', 'elm', 'ml', 'fs', 'clj', 'ex', 'exs', 'erl',
  'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'cmd',
  'css', 'scss', 'sass', 'less', 'styl', 'html', 'htm', 'vue', 'svelte', 'astro', 'mdx',
  'log', 'txt', 'text', 'csv', 'tsv', 'diff', 'patch',
  'dockerfile', 'mk', 'cmake', 'proto', 'graphql', 'gql', 'tf', 'hcl', 'nix', 'vim',
  'env', 'lock', 'gitignore', 'gitattributes', 'npmrc', 'nvmrc', 'example', 'sample', 'template', 'snap',
];

/** The largest file that is read and drawn. */
export const MAX_BYTES = 2 * 1024 * 1024;

export type Contents = { kind: 'text'; text: string } | { kind: 'empty' | 'large' | 'binary' };

/** Whether a file is too large to read at all. */
export function tooLarge(bytes: number): boolean {
  return bytes > MAX_BYTES;
}

/** A file's bytes as text, or why they are not drawn. Text is valid UTF-8 with no NUL byte. */
export function contentsOf(data: ArrayBuffer): Contents {
  if (tooLarge(data.byteLength)) return { kind: 'large' };
  if (!data.byteLength) return { kind: 'empty' };
  if (new Uint8Array(data).includes(0)) return { kind: 'binary' };
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    // A lone byte-order mark is an empty file too.
    return text ? { kind: 'text', text: text.replace(/\r\n?/g, '\n') } : { kind: 'empty' };
  } catch {
    return { kind: 'binary' };
  }
}

export const MESSAGES = {
  empty: 'This file is empty.',
  large: 'This file is over 2 MB, too large to show here.',
  binary: 'This file is not text, so it cannot be shown here.',
  unreadable: 'This file could not be read.',
} as const;

/** The 1-based line for a link's `eState.line` (counted from 0), kept inside a text of `lines` lines. */
export function lineNumber(line: unknown, lines: number): number | null {
  if (typeof line !== 'number' || !Number.isFinite(line)) return null;
  return Math.min(Math.max(Math.floor(line) + 1, 1), Math.max(lines, 1));
}

/** What the find panel says beside its box: which match of how many. */
export function countText(words: string, at: number, total: number, max: number): string {
  if (!words) return '';
  if (!total) return 'No matches';
  const all = total >= max ? `${max}+` : String(total);
  return at ? `${at} of ${all}` : all;
}

/** The one change that turns `prev` into `next`, leaving what they share at both ends. Null when they match. */
export function changeBetween(prev: string, next: string): { from: number; to: number; insert: string } | null {
  if (prev === next) return null;
  let from = 0;
  const max = Math.min(prev.length, next.length);
  while (from < max && prev[from] === next[from]) from++;
  let endPrev = prev.length;
  let endNext = next.length;
  while (endPrev > from && endNext > from && prev[endPrev - 1] === next[endNext - 1]) {
    endPrev--;
    endNext--;
  }
  return { from, to: endPrev, insert: next.slice(from, endNext) };
}
