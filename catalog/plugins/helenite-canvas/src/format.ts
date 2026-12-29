// The JSON Canvas file (jsoncanvas.org), read and written. What is not known here is kept: every card and line stays the
// object it was read as, so fields and kinds of another program are written back as they were.

export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Raw = Readonly<Record<string, unknown>>;

/** A card or a group. Only what a reader needs is named; the rest is still there. */
export interface Card extends Raw {
  readonly id: string;
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Line extends Raw {
  readonly id: string;
  readonly fromNode: string;
  readonly toNode: string;
}

/** A canvas. Never changed in place: an edit makes a new one, which is what makes merging and undo simple. */
export interface Doc {
  /** Everything in the file besides its cards and lines, in its order (with `nodes` and `edges` marking their places). */
  readonly rest: Raw;
  /** Every entry of `nodes`, the ones that cannot be drawn too. Later ones lie on top. */
  readonly nodes: readonly unknown[];
  readonly edges: readonly unknown[];
}

export const EMPTY: Doc = { rest: {}, nodes: [], edges: [] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const idOf = (v: unknown): string | null => (isObject(v) && typeof v.id === 'string' && v.id ? v.id : null);

export const isCard = (v: unknown): v is Card =>
  idOf(v) !== null && isObject(v) && typeof v.type === 'string' && isNumber(v.x) && isNumber(v.y) && isNumber(v.width) && isNumber(v.height);

export const isLine = (v: unknown): v is Line => idOf(v) !== null && isObject(v) && typeof v.fromNode === 'string' && typeof v.toNode === 'string';

export const cards = (doc: Doc): Card[] => doc.nodes.filter(isCard);
export const lines = (doc: Doc): Line[] => doc.edges.filter(isLine);
export const cardOf = (doc: Doc, id: string): Card | undefined => doc.nodes.find((n): n is Card => isCard(n) && n.id === id);

export const text = (raw: Raw, key: string): string => (typeof raw[key] === 'string' ? (raw[key] as string) : '');

/** Why a file cannot be read, in words for the reader. */
export class Unreadable extends Error {}

/** Reads a file. An empty one is an empty canvas; anything that is not a canvas throws, so it is never written over. */
export function parse(source: string): Doc {
  const body = source.replace(/^\uFEFF/, '');
  if (!body.trim()) return EMPTY;
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch (e) {
    throw new Unreadable(e instanceof Error ? e.message : String(e));
  }
  if (!isObject(data)) throw new Unreadable('It holds no canvas.');
  for (const key of ['nodes', 'edges']) if (data[key] !== undefined && !Array.isArray(data[key])) throw new Unreadable(`Its “${key}” are not a list.`);
  return { rest: data, nodes: (data.nodes as unknown[]) ?? [], edges: (data.edges as unknown[]) ?? [] };
}

/** Writes it as Obsidian does: a card or line to a row, so git shows what changed. */
export function serialize(doc: Doc): string {
  const out: Record<string, unknown> = { ...doc.rest, nodes: doc.nodes, edges: doc.edges };
  const list = (items: readonly unknown[]): string => (items.length ? `[\n${items.map((i) => `\t\t${JSON.stringify(i)}`).join(',\n')}\n\t]` : '[]');
  const rows = Object.entries(out).map(([key, value]) => `\t${JSON.stringify(key)}:${key === 'nodes' || key === 'edges' ? list(value as unknown[]) : JSON.stringify(value)}`);
  return `{\n${rows.join(',\n')}\n}`;
}

/** Obsidian's own kind of id: 16 hex digits. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
}

const FENCE = /^\s*(`{3,}|~{3,})helenite-app[ \t]*([^\n]*)\n([\s\S]*?)\n?[ \t]*\1[ \t]*\s*$/;

/** The app a text card shows, when the card is one app block and nothing else. */
export function appIn(source: string): string | null {
  const m = FENCE.exec(source);
  if (!m) return null;
  return [...m[2]!.split(/\s+/), ...m[3]!.trim().split(/\s+/).slice(0, 1)].find((w) => /^[a-z][a-z0-9-]{1,40}$/.test(w)) ?? null;
}

/** The id stands inside the block: outside a note, the words after the fence's language are not passed on. */
export const appBlock = (id: string): string => `\`\`\`helenite-app\n${id}\n\`\`\``;

/** A block with its app named only on the fence, as one copied from a note is, with the name moved inside for drawing. */
export function drawable(source: string): string {
  const m = FENCE.exec(source);
  if (!m || !m[2]!.trim()) return source;
  const words = m[2]!.trim().split(/\s+/).map((w) => w.replace('=', ': '));
  return `${m[1]}helenite-app\n${[...words, m[3]].filter(Boolean).join('\n')}\n${m[1]}`;
}

const TASK = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)(.)(\]\s)/;

/** Ticks or clears the nth task of a markdown text, counted as they are drawn. Null when there is no such task. */
export function setTask(source: string, n: number, done: boolean): string | null {
  const rows = source.split('\n');
  let at = 0;
  let fence = '';
  let i = 0;
  if (rows[0]?.trim() === '---') {
    const end = rows.findIndex((r, k) => k > 0 && r.trim() === '---');
    if (end > 0) i = end + 1;
  }
  for (; i < rows.length; i++) {
    const mark = /^\s*(?:>\s*)*(`{3,}|~{3,})/.exec(rows[i]!)?.[1] ?? '';
    if (fence) {
      if (mark.startsWith(fence)) fence = '';
      continue;
    }
    if (mark) {
      fence = mark;
      continue;
    }
    if (!TASK.test(rows[i]!) || at++ !== n) continue;
    rows[i] = rows[i]!.replace(TASK, `$1${done ? 'x' : ' '}$3`);
    return rows.join('\n');
  }
  return null;
}
