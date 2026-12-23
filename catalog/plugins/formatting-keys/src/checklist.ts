// The checkbox command: a line gets a box, then a tick, then loses the tick.
import { Change, Edit, Line, Selection, linesOf, mapPos, tidy } from './edit';

/** 1 indentation and quote signs, 2 list sign and its space, 3 what is in the box. */
const ITEM = /^([ \t]*(?:>[ \t]*)*)((?:[-*+]|\d+[.)])(?:[ \t]+|$))?(?:\[(.)\](?=[ \t]|$))?/;

export function toggleChecklist(doc: string, selections: Selection[]): Edit {
  const lines = new Map<number, Line>();
  for (const sel of selections) {
    const own = linesOf(doc, sel);
    for (const l of own) if (own.length === 1 || l.text.trim()) lines.set(l.from, l);
  }
  const items = [...lines.values()].map((line) => ({ line, m: ITEM.exec(line.text)! }));
  const boxed = (m: RegExpExecArray): boolean => !!m[2] && m[3] !== undefined;
  const unboxed = items.filter((i) => !boxed(i.m));
  const tick = items.some((i) => i.m[3] === ' ') ? 'x' : ' ';
  const changes: Change[] = [];
  for (const { line, m } of unboxed.length ? unboxed : items) {
    const list = line.from + m[1].length;
    if (boxed(m)) {
      const at = list + m[2].length + 1;
      changes.push({ from: at, to: at + 1, insert: tick });
      continue;
    }
    if (!m[2]) changes.push({ from: list, to: list, insert: '- [ ] ' });
    else {
      const at = list + m[2].length;
      const gap = /[ \t]$/.test(m[2]) ? '' : ' ';
      changes.push({ from: at, to: at, insert: `${gap}[ ] ` });
    }
  }
  const all = tidy(changes);
  const move = (p: number): number => mapPos(all, p, 1);
  return { changes: all, selections: selections.map((s) => ({ anchor: move(s.anchor), head: move(s.head) })) };
}
