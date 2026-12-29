// Changes to a canvas. Each takes one and gives a new one back; the cards it leaves alone stay the same objects.
import { cardOf, cards, idOf, isLine, lines, newId, text, type Card, type Doc, type Line, type Raw, type Side } from './format';
import { contains, type Rect } from './geometry';

/** Sets fields of one card. `undefined` takes a field away. */
export function patchCard(doc: Doc, id: string, fields: Record<string, unknown>): Doc {
  return { ...doc, nodes: doc.nodes.map((n) => (idOf(n) === id ? patched(n as Raw, fields) : n)) };
}

export function patchLine(doc: Doc, id: string, fields: Record<string, unknown>): Doc {
  return { ...doc, edges: doc.edges.map((e) => (idOf(e) === id ? patched(e as Raw, fields) : e)) };
}

function patched(raw: Raw, fields: Record<string, unknown>): Raw {
  const out: Record<string, unknown> = { ...raw, ...fields };
  for (const [k, v] of Object.entries(fields)) if (v === undefined) delete out[k];
  return out;
}

export function addCard(doc: Doc, card: Omit<Card, 'id'> & Record<string, unknown>): { doc: Doc; id: string } {
  const id = newId();
  const { x, y, width, height, type, ...rest } = card as Record<string, unknown>;
  return { doc: { ...doc, nodes: [...doc.nodes, { id, type, ...rest, x, y, width, height }] }, id };
}

export function addLine(doc: Doc, from: { id: string; side: Side }, to: { id: string; side: Side }): { doc: Doc; id: string } {
  const same = lines(doc).find((l) => l.fromNode === from.id && l.toNode === to.id && l.fromSide === from.side && l.toSide === to.side);
  if (same) return { doc, id: same.id };
  const line: Line = { id: newId(), fromNode: from.id, fromSide: from.side, toNode: to.id, toSide: to.side };
  return { doc: { ...doc, edges: [...doc.edges, line] }, id: line.id };
}

/** Takes a card or a line away, and with a card the lines that end at it. */
export function remove(doc: Doc, id: string): Doc {
  return {
    ...doc,
    nodes: doc.nodes.filter((n) => idOf(n) !== id),
    edges: doc.edges.filter((e) => idOf(e) !== id && !(isLine(e) && (e.fromNode === id || e.toNode === id))),
  };
}

/** What moves with a card: itself, and for a group everything that lies wholly inside it. */
export function movesWith(doc: Doc, id: string): string[] {
  const card = cardOf(doc, id);
  if (!card || card.type !== 'group') return [id];
  return [id, ...cards(doc).filter((c) => c.id !== id && contains(card, c)).map((c) => c.id)];
}

export function moveTo(doc: Doc, places: ReadonlyMap<string, Partial<Rect>>): Doc {
  return { ...doc, nodes: doc.nodes.map((n) => { const p = places.get(idOf(n) ?? ''); return p ? { ...(n as Raw), ...p } : n; }) };
}

/** Follows a renamed or moved file or folder. The same canvas back when no card shows it. */
export function renameFile(doc: Doc, from: string, to: string): Doc {
  let changed = false;
  const follow = (path: string): string => (path === from ? to : path.startsWith(`${from}/`) ? to + path.slice(from.length) : path);
  const nodes = doc.nodes.map((n) => {
    if (!idOf(n)) return n;
    const raw = n as Raw;
    const key = raw.type === 'file' ? 'file' : raw.type === 'group' ? 'background' : '';
    const was = key && text(raw, key);
    if (!was || follow(was) === was) return n;
    changed = true;
    return { ...raw, [key]: follow(was) };
  });
  return changed ? { ...doc, nodes } : doc;
}
