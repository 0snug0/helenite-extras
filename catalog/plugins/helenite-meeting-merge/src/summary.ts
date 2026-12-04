// One combined summary from a meeting note's source blocks. Text only; main.ts runs the optional command and writes.
import { diceOf } from './match';
import { escapeMarkers, findBlocks, isEmptyBlock, replaceInner, splitFrontmatter, type Block } from './markdown';

export const SUMMARY = 'MEETING SUMMARY';

/** The note's filled source blocks, in the order they appear. */
/** The source names to look for: upper case, never the combined summary itself (it must not feed on itself). */
const wanted = (names: string[]): Set<string> => new Set(names.map((n) => n.trim().toUpperCase()).filter((n) => n && n !== SUMMARY));

/** A block's name as a source: `ZOOM NOTES`, or `ZOOM NOTES (merged)` for the copy a merge added. */
const label = (b: Block): string => (b.merged ? `${b.name} (merged)` : b.name);

/** The distinct source names of these blocks: a merged copy of a source is that source. */
export const sourceNames = (blocks: Block[]): string[] => [...new Set(blocks.map((b) => b.name))];

/** The note's filled source blocks, in the order they appear; a merge's copy `X (merged)` counts as source X too. */
export function sourceBlocks(text: string, names: string[]): Block[] {
  const want = wanted(names);
  const seen = new Set<string>();
  return findBlocks(splitFrontmatter(text).body).filter((b) => {
    if (!want.has(b.name) || isEmptyBlock(b) || seen.has(label(b))) return false;
    seen.add(label(b));
    return true;
  });
}

/** A short fingerprint of the sources (FNV-1a), so the summary is written again only when they change. */
export function sourceHash(blocks: Block[]): string {
  let h = 0x811c9dc5;
  const text = blocks.map((b) => `${label(b)}\u0000${b.inner.trim()}`).join('\u0001');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

interface Item {
  text: string;
  /** null: not a checkbox. */
  checked: boolean | null;
  /** Indented lines under the item (sub-bullets, continuation), as written. */
  children: string[];
}

interface Group {
  key: string;
  title: string;
  items: Item[];
}

const BULLET = /^(\s{0,1})(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;

/** Words only: no markdown, links reduced to their text, lower case. */
export function itemKey(text: string): string {
  return text
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

const headKey = (title: string): string => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A block's text as headed groups of items. Text before any heading is a group with an empty title. */
function parseSource(inner: string): Group[] {
  const groups: Group[] = [{ key: '', title: '', items: [] }];
  let item: Item | null = null;
  for (const raw of inner.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    const h = /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(line) ?? /^\s*\*\*([^*]+?):?\*\*:?\s*$/.exec(line);
    if (h) {
      const title = h[1].replace(/:$/, '').trim();
      groups.push({ key: headKey(title), title, items: [] });
      item = null;
      continue;
    }
    const b = BULLET.exec(line);
    const group = groups[groups.length - 1];
    if (b) {
      item = { text: b[3].trim(), checked: b[2] === undefined ? null : b[2] !== ' ', children: [] };
      group.items.push(item);
    } else if (item && /^\s/.test(line)) item.children.push(line);
    else {
      item = { text: line.trim(), checked: null, children: [] };
      group.items.push(item);
    }
  }
  return groups.filter((g) => g.items.length);
}

/** Similar items (by `threshold`, 0 to 1) are one: the longer text, checked if any copy is, every distinct sub-line. */
function addItem(items: Item[], next: Item, threshold: number): void {
  const k = itemKey(next.text);
  const same = items.find((i) => diceOf(itemKey(i.text), k) >= threshold);
  if (!same) {
    items.push({ ...next, children: [...next.children] });
    return;
  }
  if (next.text.length > same.text.length) same.text = next.text;
  if (same.checked !== null || next.checked !== null) same.checked = !!same.checked || !!next.checked;
  for (const c of next.children) if (!same.children.some((x) => itemKey(x) === itemKey(c))) same.children.push(c);
}

/**
 * The model-free summary: for each heading in any source (in the order first seen), every item from every source under
 * it, near-duplicates (similarity at least `threshold`) kept once. The result never contains a comment marker.
 */
export function modelFreeSummary(blocks: Block[], threshold = 0.85): string {
  const groups: Group[] = [];
  for (const block of blocks) {
    for (const g of parseSource(block.inner)) {
      let into = groups.find((x) => x.key === g.key);
      if (!into) groups.push((into = { key: g.key, title: g.title, items: [] }));
      for (const item of g.items) addItem(into.items, item, threshold);
    }
  }
  const out: string[] = [];
  for (const g of groups) {
    if (out.length) out.push('');
    if (g.title) out.push(`#### ${g.title}`, '');
    for (const i of g.items) {
      out.push(`- ${i.checked === null ? '' : i.checked ? '[x] ' : '[ ] '}${i.text}`);
      for (const c of i.children) out.push(/^\s{2,}/.test(c) ? c : `  ${c.trim()}`);
    }
  }
  return escapeMarkers(out.join('\n'));
}

/** The prompt sent to the summary command on stdin. */
export function commandPrompt(blocks: Block[]): string {
  const parts = blocks.map((b) => `=== ${label(b)} ===\n${b.inner.trim()}`);
  return [
    'Several tools summarized the same meeting. Combine their summaries into one.',
    'Write markdown only: #### headings (for example Key Outcomes, Decisions, Action Items) with bullet points under them.',
    'Keep every distinct fact, decision and action item once; merge items that say the same thing. Keep the owner and due',
    'date of an action item, and write action items as "- [ ] " checkboxes ("- [x] " when a source marks one done).',
    'Do not add a title, an introduction or anything that is not in the sources. Do not use HTML comments.',
    '',
    ...parts,
  ].join('\n');
}

/** A command's answer as block content: a wrapping code fence removed, comment markers escaped. Throws when empty. */
export function cleanCommandOutput(out: string): string {
  let text = out.trim();
  const fenced = /^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/.exec(text);
  if (fenced) text = fenced[1].trim();
  if (!text) throw new Error('the command wrote nothing');
  return escapeMarkers(text);
}

/** The block's content: a line naming the sources, then the summary. */
export function summaryContent(summary: string, blocks: Block[]): string {
  const names = sourceNames(blocks).map((n) => n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()));
  return `*Combined from ${names.join(' and ')}.*\n\n${summary.trim()}`;
}

/**
 * `text` with the summary block holding `content`. An existing block's inside is replaced and nothing else changes; a
 * note without one gets `### Summary` and the block after its frontmatter and title line.
 */
export function writeSummary(text: string, content: string): string {
  const { frontmatter, body } = splitFrontmatter(text);
  const safe = escapeMarkers(content);
  const existing = findBlocks(body).find((b) => b.name === SUMMARY);
  if (existing) return frontmatter + replaceInner(body, existing, safe);
  const block = `### Summary\n<!-- BEGIN ${SUMMARY} -->\n${safe.trim()}\n<!-- END ${SUMMARY} -->\n`;
  const title = /^(\s*\n)*#[ \t][^\n]*(\n|$)/.exec(body);
  if (title) {
    const after = body.slice(title[0].length);
    return `${frontmatter}${title[0]}${title[2] ? '' : '\n'}\n${block}${after.trim() ? `\n${after.replace(/^\n+/, '')}` : ''}`;
  }
  return `${frontmatter}${block}${body.trim() ? `\n${body.replace(/^\n+/, '')}` : ''}`;
}

export interface SourceRange {
  name: string;
  /** 0-based line of the `###` heading over the block. */
  heading: number;
  /** 0-based last line of the block (its END marker). */
  to: number;
}

/**
 * Where each source block sits, by line, with the heading right above it (only blank lines between). Reading view hides
 * the lines after such a heading until the user opens them; a block with no heading of its own is never hidden.
 */
export function sourceRanges(text: string, names: string[]): SourceRange[] {
  const want = wanted(names);
  const lineAt = (offset: number) => text.slice(0, offset).split('\n').length - 1;
  const lines = text.split('\n');
  const out: SourceRange[] = [];
  for (const b of findBlocks(text)) {
    if (!want.has(b.name)) continue;
    let h = lineAt(b.start) - 1;
    while (h >= 0 && !lines[h].trim()) h--;
    // A merged copy right after its source block is hidden with it.
    const prev = out[out.length - 1];
    if (prev && prev.to === h) {
      prev.to = lineAt(b.end);
      continue;
    }
    if (h < 0 || !/^#{1,6}[ \t]+\S/.test(lines[h])) continue;
    out.push({ name: b.name, heading: h, to: lineAt(b.end) });
  }
  return out;
}
