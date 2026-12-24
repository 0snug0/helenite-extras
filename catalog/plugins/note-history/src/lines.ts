// What changed between two texts, line by line. Pure.
import type { DiffLine } from 'helenite';

/** Past this many edits the changed middle is shown as one block that went and one that came, to keep it quick. */
const MAX_EDITS = 2000;

/** Line ends are not part of a line: a note written with other line ends has not changed to the reader. */
export const plain = (text: string): string => text.replace(/\r\n?/g, '\n');
export const sameText = (a: string, b: string): boolean => a === b || plain(a) === plain(b);

type Line = Exclude<DiffLine, { kind: 'gap' }>;

/** The shortest edit from `a` to `b` (Myers), or null when it takes more than `max` edits. */
function edits(a: readonly string[], b: readonly string[], max: number): Line[] | null {
  const n = a.length;
  const m = b.length;
  const most = Math.min(n + m, max);
  const at = new Int32Array(2 * most + 3);
  const mid = most + 1;
  const trace: Int32Array[] = [];
  let found = -1;
  for (let d = 0; d <= most && found < 0; d++) {
    trace.push(at.slice(mid - d - 1, mid + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && at[mid + k - 1]! < at[mid + k + 1]!) ? at[mid + k + 1]! : at[mid + k - 1]! + 1;
      while (x < n && x - k < m && a[x] === b[x - k]) x++;
      at[mid + k] = x;
      if (x >= n && x - k >= m) {
        found = d;
        break;
      }
    }
  }
  if (found < 0) return null;
  const out: Line[] = [];
  let x = n;
  let y = m;
  for (let d = found; d >= 0; d--) {
    const row = trace[d]!;
    const v = (k: number) => row[k + d + 1]!;
    const k = x - y;
    const down = k === -d || (k !== d && v(k - 1) < v(k + 1));
    const fromK = down ? k + 1 : k - 1;
    const fromX = d === 0 ? 0 : v(fromK);
    const fromY = d === 0 ? 0 : fromX - fromK;
    while (x > fromX && y > fromY) {
      out.push({ kind: 'same', text: a[--x]! });
      y--;
    }
    if (d > 0) out.push(down ? { kind: 'added', text: b[--y]! } : { kind: 'removed', text: a[--x]! });
  }
  return out.reverse();
}

/** In a run of changes, what went comes before what came. */
function grouped(lines: Line[]): Line[] {
  const out: Line[] = [];
  let came: Line[] = [];
  for (const line of lines) {
    if (line.kind === 'added') came.push(line);
    else {
      if (line.kind === 'same') {
        out.push(...came);
        came = [];
      }
      out.push(line);
    }
  }
  return [...out, ...came];
}

/** Every line of both texts. */
export function compare(before: string, after: string): Line[] {
  // An empty note has no lines, rather than one empty one, and the last line's end is not one more line, unless it is
  // all that changed.
  const split = (text: string) => (text === '' ? [] : text.split('\n'));
  let [old, now] = [plain(before), plain(after)];
  const ended = [old, now].map((text) => text.replace(/\n$/, '')) as [string, string];
  if (ended[0] !== ended[1]) [old, now] = ended;
  const a = split(old);
  const b = split(now);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const same = (texts: string[]): Line[] => texts.map((text) => ({ kind: 'same', text }));
  const went = a.slice(head, a.length - tail);
  const came = b.slice(head, b.length - tail);
  const middle = edits(went, came, MAX_EDITS) ?? [...went.map((text): Line => ({ kind: 'removed', text })), ...came.map((text): Line => ({ kind: 'added', text }))];
  return [...same(a.slice(0, head)), ...grouped(middle), ...same(a.slice(a.length - tail))];
}

export function counts(lines: readonly DiffLine[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const l of lines) {
    if (l.kind === 'added') added++;
    else if (l.kind === 'removed') removed++;
  }
  return { added, removed };
}

/** Only the changes and `around` lines beside each; the rest is told as a number of lines. */
export function nearChanges(lines: readonly Line[], around = 2): DiffLine[] {
  const keep = new Uint8Array(lines.length);
  lines.forEach((l, i) => {
    if (l.kind !== 'same') keep.fill(1, Math.max(0, i - around), i + around + 1);
  });
  const out: DiffLine[] = [];
  let left = 0;
  const gap = () => {
    if (left) out.push({ kind: 'gap', count: left });
    left = 0;
  };
  lines.forEach((l, i) => {
    if (!keep[i]) return void left++;
    gap();
    out.push(l);
  });
  gap();
  return out;
}

/** "1 added, 2 removed". */
export function summary(c: { added: number; removed: number }): string {
  return [c.added && `${c.added} added`, c.removed && `${c.removed} removed`].filter(Boolean).join(', ');
}
