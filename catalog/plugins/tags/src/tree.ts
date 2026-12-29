// The order the pane lists tags in: each under its parent. Pure.
import type { Tag, TagIndex } from './index';

export type Sort = 'count' | 'name';

export interface Row {
  tag: Tag;
  depth: number;
}

const parentOf = (key: string) => key.slice(0, Math.max(0, key.lastIndexOf('/')));

/** With a filter, the tags that match it and the parents they sit under. */
export function rows(index: TagIndex, sort: Sort, filter: string): Row[] {
  const want = filter.trim().replace(/^#/, '').toLowerCase();
  const shown = new Set<string>();
  for (const key of index.keys()) {
    if (!key.includes(want)) continue;
    for (let k = key; k && !shown.has(k); k = parentOf(k)) shown.add(k);
  }
  const children = new Map<string, Tag[]>();
  for (const key of shown) {
    const list = children.get(parentOf(key));
    if (list) list.push(index.get(key)!);
    else children.set(parentOf(key), [index.get(key)!]);
  }
  const byName = (a: Tag, b: Tag) => a.key.localeCompare(b.key);
  const order = sort === 'name' ? byName : (a: Tag, b: Tag) => b.notes.length - a.notes.length || byName(a, b);
  const out: Row[] = [];
  const walk = (parent: string, depth: number) => {
    for (const tag of (children.get(parent) ?? []).sort(order)) {
      out.push({ tag, depth });
      walk(tag.key, depth + 1);
    }
  };
  walk('', 0);
  return out;
}
