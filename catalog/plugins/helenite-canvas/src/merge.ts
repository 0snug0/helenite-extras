// Two changes to one canvas, made at the same time in two places, put together. What was changed here since `base` is
// done again on `theirs`, card by card and field by field, so neither side writes over what the other did.
import { idOf, isCard, newId, type Doc, type Raw } from './format';

export interface Merged {
  doc: Doc;
  /** Cards whose text was changed in both places: ours stayed, and theirs is a new card beside it. */
  copies: string[];
}

export interface MergeOptions {
  /** Cards in someone's hand here (being typed in or dragged): they stay, also when the other side deleted them. */
  held?: ReadonlySet<string>;
}

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
/** What a card holds, as opposed to where it lies: this is never lost to a deletion on the other side. */
const CONTENT = ['text', 'file', 'subpath', 'url', 'label'];
/** Room between a card and the copy put beside it. */
const GAP = 40;

function byId(items: readonly unknown[]): Map<string, Raw> {
  const out = new Map<string, Raw>();
  for (const i of items) {
    const id = idOf(i);
    if (id !== null && !out.has(id)) out.set(id, i as Raw);
  }
  return out;
}

const changedKeys = (from: Raw, to: Raw): string[] => [...new Set([...Object.keys(from), ...Object.keys(to)])].filter((k) => !same(from[k], to[k]));

function mergeItem(base: Raw, mine: Raw, theirs: Raw): Raw {
  const out: Record<string, unknown> = { ...theirs };
  for (const k of changedKeys(base, mine)) {
    if (k in mine) out[k] = mine[k];
    else delete out[k];
  }
  return out;
}

function mergeList(base: readonly unknown[], mine: readonly unknown[], theirs: readonly unknown[], held: ReadonlySet<string>, copy?: (mine: Raw, theirs: Raw) => void): unknown[] {
  const [was, now, there] = [byId(base), byId(mine), byId(theirs)];
  const out: unknown[] = [];
  const done = new Set<string>();
  for (const item of theirs) {
    const id = idOf(item);
    // An entry with no id cannot be told apart from another, and a second one with the same id is not ours to judge.
    if (id === null || done.has(id)) {
      out.push(item);
      continue;
    }
    done.add(id);
    const [b, m, t] = [was.get(id), now.get(id), item as Raw];
    if (!m) {
      // Deleted here. It stays when the other side has written something new in it since.
      if (!b || CONTENT.some((k) => !same(b[k], t[k]))) out.push(t);
      continue;
    }
    if (!b) {
      out.push(same(m, t) ? t : { ...t, ...m });
      continue;
    }
    if (typeof m.text === 'string' && typeof t.text === 'string' && m.text !== b.text && t.text !== b.text && m.text !== t.text) copy?.(m, t);
    out.push(same(b, m) ? t : mergeItem(b, m, t));
  }
  for (const [id, m] of now) {
    if (there.has(id)) continue;
    const b = was.get(id);
    // New here, or deleted there while something was written in it here.
    if (!b || held.has(id) || CONTENT.some((k) => !same(b[k], m[k]))) out.push(m);
  }
  return out;
}

export function merge(base: Doc, mine: Doc, theirs: Doc, o: MergeOptions = {}): Merged {
  if (mine === base || (same(mine.nodes, base.nodes) && same(mine.edges, base.edges) && same(mine.rest, base.rest))) return { doc: theirs, copies: [] };
  if (same(theirs, base)) return { doc: mine, copies: [] };
  const held = o.held ?? new Set<string>();
  const beside: Raw[] = [];
  const nodes = mergeList(base.nodes, mine.nodes, theirs.nodes, held, (m, t) => {
    const at = isCard(m) ? { x: m.x + m.width + GAP, y: m.y } : {};
    beside.push({ ...t, ...at, id: newId() });
  });
  const kept = byId(nodes);
  const [was, now] = [byId(base.nodes), byId(mine.nodes)];
  // A line whose card was taken away here goes with it, also one drawn there in the meantime.
  const gone = (id: unknown): boolean => typeof id === 'string' && was.has(id) && !now.has(id) && !kept.has(id);
  const edges = mergeList(base.edges, mine.edges, theirs.edges, held).filter((e) => idOf(e) === null || !(gone((e as Raw).fromNode) || gone((e as Raw).toNode)));
  return { doc: { rest: mergeItem(base.rest, mine.rest, theirs.rest), nodes: [...nodes, ...beside], edges }, copies: beside.map((c) => c.id as string) };
}
