// The marked stretches of one line of markdown: enough of it to know what is bold, italic, code or a link.

export type Kind = 'bold' | 'italic' | 'strike' | 'highlight' | 'code' | 'link';
/** Offsets within the line: the opening mark is [from, start), the content [start, end), the closing mark [end, to). */
export interface Span { kind: Kind; from: number; start: number; end: number; to: number }

const WORD = /[\p{L}\p{N}]/u;
const LINK = /!?\[((?:\\.|[^\[\]\\]|\[[^\[\]]*\])*)\]\((?:<[^>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+"[^"]*")?\)/y;

interface Open { char: string; from: number; left: number }

export function spansOf(line: string): Span[] {
  const spans: Span[] = [];
  const stack: Open[] = [];
  let i = 0;
  while (i < line.length) {
    const char = line[i];
    if (char === '\\') { i += 2; continue; }
    if (char === '`') {
      const n = runLength(line, i);
      const end = closingTicks(line, i + n, n);
      if (end !== -1) {
        spans.push({ kind: 'code', from: i, start: i + n, end, to: end + n });
        i = end + n;
      } else i += n;
      continue;
    }
    if (char === '[') {
      LINK.lastIndex = i;
      const m = LINK.exec(line);
      if (m) {
        const start = i + 1;
        const end = start + m[1].length;
        spans.push({ kind: 'link', from: i, start, end, to: i + m[0].length });
        for (const s of spansOf(m[1])) spans.push({ kind: s.kind, from: s.from + start, start: s.start + start, end: s.end + start, to: s.to + start });
        i += m[0].length;
        continue;
      }
    }
    if (char !== '*' && char !== '_' && char !== '~' && char !== '=') { i++; continue; }
    const n = runLength(line, i);
    const before = line[i - 1] ?? ' ';
    const after = line[i + n] ?? ' ';
    const opens = !/\s/.test(after) && !(char === '_' && WORD.test(before));
    const closes = !/\s/.test(before) && !(char === '_' && WORD.test(after));
    const pair = char === '~' || char === '=';
    let left = pair && n !== 2 ? 0 : n;
    let at = i;
    while (closes && left > 0) {
      let k = stack.length - 1;
      while (k >= 0 && stack[k].char !== char) k--;
      if (k < 0) break;
      const open = stack[k];
      const use = open.left >= 2 && left >= 2 ? 2 : 1;
      const kind: Kind = char === '~' ? 'strike' : char === '=' ? 'highlight' : use === 2 ? 'bold' : 'italic';
      const start = open.from + open.left;
      spans.push({ kind, from: start - use, start, end: at, to: at + use });
      open.left -= use;
      left -= use;
      at += use;
      stack.length = open.left ? k + 1 : k;
    }
    if (opens && left > 0) stack.push({ char, from: at, left });
    i += n;
  }
  return spans;
}

function runLength(line: string, i: number): number {
  let n = 1;
  while (line[i + n] === line[i]) n++;
  return n;
}

function closingTicks(line: string, from: number, n: number): number {
  for (let i = line.indexOf('`', from); i !== -1; i = line.indexOf('`', i + runLength(line, i))) if (runLength(line, i) === n) return i;
  return -1;
}
