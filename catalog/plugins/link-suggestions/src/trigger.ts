// Whether the cursor sits in a `[[` the list should open for. Pure: it reads lines, not the editor.

export interface LinkQuery {
  /** Column just after `[[`. */
  start: number;
  /** Everything typed between `[[` and the cursor. */
  text: string;
  mode: 'note' | 'heading';
  /** The note named before `#`; '' means the note being edited. */
  note: string;
  /** What the list is filtered by. */
  word: string;
}

export function linkQuery(getLine: (n: number) => string, line: number, ch: number): LinkQuery | null {
  const before = getLine(line).slice(0, ch);
  const open = before.lastIndexOf('[[');
  if (open < 0 || before[open - 1] === '!' || before[open - 1] === '\\') return null;
  const text = before.slice(open + 2);
  if (/[[\]|^]/.test(text)) return null;
  if (inInlineCode(before.slice(0, open)) || inCodeBlock(getLine, line)) return null;
  const hash = text.indexOf('#');
  if (hash < 0) return { start: open + 2, text, mode: 'note', note: '', word: text };
  return { start: open + 2, text, mode: 'heading', note: text.slice(0, hash).trim(), word: text.slice(hash + 1) };
}

/** Whether a code span opened on this line is still open at the end of `before`. */
export function inInlineCode(before: string): boolean {
  let fence = 0;
  for (const run of before.match(/`+/g) ?? []) {
    if (!fence) fence = run.length;
    else if (run.length === fence) fence = 0;
  }
  return fence > 0;
}

const FENCE = /^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/;
const LIST = /^\s*(?:[-*+]|\d+[.)])\s/;

/** Whether `line` is inside a fenced block (or is its opening line) or an indented code block. */
export function inCodeBlock(getLine: (n: number) => string, line: number): boolean {
  let fence = '';
  let list = false;
  let indented = false;
  let blank = true;
  for (let n = 0; n <= line; n++) {
    const text = getLine(n);
    const mark = FENCE.exec(text);
    if (fence) {
      if (mark && mark[1]![0] === fence[0] && mark[1]!.length >= fence.length && !mark[2]!.trim()) {
        if (n === line) return true;
        fence = '';
        blank = false;
      }
      continue;
    }
    if (mark && !(mark[1]![0] === '`' && mark[2]!.includes('`'))) {
      fence = mark[1]!;
      indented = false;
      continue;
    }
    const deep = /^(?: {4}|\t)/.test(text);
    // Four spaces make code only after a blank line or more code, and never inside a list.
    indented = deep && !list && (blank || indented);
    if (LIST.test(text)) list = true;
    else if (text.trim() && !/^\s/.test(text)) list = false;
    blank = !text.trim();
  }
  return !!fence || indented;
}
