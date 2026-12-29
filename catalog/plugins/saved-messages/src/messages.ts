// The saved messages: what data.json holds, and what adding, editing, moving and deleting do to it.

export interface Message {
  id: string;
  name: string;
  text: string;
}

export interface Draft {
  name: string;
  text: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const firstLine = (text: string): string => text.trim().split('\n')[0]!.slice(0, 40);

export const newId = (): string => Math.random().toString(36).slice(2, 10);

/** The messages in what was read, keeping each one that can still be read: a damaged one does not take the others. */
export function readMessages(data: unknown): Message[] {
  const list = Array.isArray(data) ? data : isObject(data) && Array.isArray(data.messages) ? data.messages : [];
  const ids = new Set<string>();
  const out: Message[] = [];
  for (const m of list) {
    if (!isObject(m)) continue;
    const text = typeof m.text === 'string' ? m.text : '';
    const name = typeof m.name === 'string' && m.name.trim() ? m.name.trim() : firstLine(text);
    if (!name) continue;
    let id = typeof m.id === 'string' && m.id && !ids.has(m.id) ? m.id : newId();
    while (ids.has(id)) id = newId();
    ids.add(id);
    out.push({ ...m, id, name, text });
  }
  return out;
}

/** The end of the object that opens at `from`, or -1. Braces inside strings do not count. */
function closing(s: string, from: number): number {
  let depth = 0;
  let quoted = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && !--depth) return i;
  }
  return -1;
}

/** What a file that is no JSON any more still holds: every whole message in it. */
export function salvage(raw: string): Message[] {
  const found: unknown[] = [];
  for (let at = raw.indexOf('{'); at >= 0; at = raw.indexOf('{', at + 1)) {
    const end = closing(raw, at);
    if (end < 0) continue;
    try {
      const o: unknown = JSON.parse(raw.slice(at, end + 1));
      if (!isObject(o) || typeof o.text !== 'string') continue;
      found.push(o);
      at = end;
    } catch {
      // Not this one; an object inside it may still be whole.
    }
  }
  return readMessages(found);
}

export const add = (all: Message[], d: Draft, id = newId()): Message[] => [...all, { id, name: d.name.trim(), text: d.text }];

export const edit = (all: Message[], id: string, d: Draft): Message[] => all.map((m) => (m.id === id ? { ...m, name: d.name.trim(), text: d.text } : m));

export const remove = (all: Message[], id: string): Message[] => all.filter((m) => m.id !== id);

export function move(all: Message[], id: string, by: number): Message[] {
  const from = all.findIndex((m) => m.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= all.length) return all;
  const out = [...all];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}
