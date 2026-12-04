// Reading a meeting note's text: frontmatter, marker blocks (`<!-- BEGIN X -->` ... `<!-- END X -->`) and sections.
// Text-only helpers shared by merge.ts and summary.ts.

export interface Split {
  /** The frontmatter with its `---` fences and the line break after them, or ''. */
  frontmatter: string;
  body: string;
}

export function splitFrontmatter(text: string): Split {
  const m = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  return m ? { frontmatter: m[0], body: text.slice(m[0].length) } : { frontmatter: '', body: text };
}

export interface Block {
  /** The marker name, upper case words: `LOCAL SUMMARY` in `<!-- BEGIN LOCAL SUMMARY (do not edit) -->`. */
  name: string;
  /** Offsets into the text: the BEGIN marker's start, the END marker's end, and the inner content between them. */
  start: number;
  end: number;
  innerStart: number;
  innerEnd: number;
  inner: string;
  /** `<!-- BEGIN X (merged) -->`: another note's copy of block X, added by a merge. It counts as X. */
  merged: boolean;
}

const BEGIN = /<!--[ \t]*BEGIN[ \t]+([A-Z0-9][A-Z0-9_]*(?:[ -][A-Z0-9_]+)*)\b[^\n]*?-->/g;

/** The marker blocks in `text`, in order. A BEGIN without its END is not a block. Blocks do not nest. */
export function findBlocks(text: string): Block[] {
  const out: Block[] = [];
  BEGIN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = BEGIN.exec(text))) {
    const name = m[1];
    // Like BEGIN, an END may have text after the name (`<!-- END ZOOM NOTES (auto) -->`), but not more of a name.
    const end = new RegExp(`<!--[ \\t]*END[ \\t]+${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![ -]?[A-Z0-9_])[^\\n]*?-->`, 'g');
    end.lastIndex = m.index + m[0].length;
    const e = end.exec(text);
    if (!e) continue;
    out.push({ name, start: m.index, end: e.index + e[0].length, innerStart: m.index + m[0].length, innerEnd: e.index, inner: text.slice(m.index + m[0].length, e.index), merged: /\(merged\)/i.test(m[0]) });
    BEGIN.lastIndex = e.index + e[0].length;
  }
  return out;
}

export const isEmptyBlock = (b: Block): boolean => !b.inner.trim();

/** Replaces only the inner content of `block` (found in `text`), keeping both markers as they are. */
export function replaceInner(text: string, block: Block, inner: string): string {
  const body = inner.trim() ? `\n${inner.replace(/^\n+|\s+$/g, '')}\n` : '\n';
  return text.slice(0, block.innerStart) + body + text.slice(block.innerEnd);
}

/** Text the user can read in a block without it ending the block or opening a comment: `<!--` and `-->` escaped. */
export function escapeMarkers(text: string): string {
  return text.replace(/<!--/g, '&lt;!--').replace(/--!?>/g, '--&gt;');
}

export interface Section {
  /** The heading line as written, line break included (`### Agenda\n`), or null for the text before the first heading. */
  heading: string | null;
  /** Everything after the heading line up to the next section. */
  content: string;
}

/**
 * The body cut at its level 2 and 3 headings. Headings inside marker blocks and code fences do not cut it, so a source
 * block's own `## Key Outcomes` stays in its section. `joinSections` gives the body back unchanged.
 */
export function splitSections(body: string): Section[] {
  const blocks = findBlocks(body);
  const inBlock = (at: number) => blocks.some((b) => at > b.start && at < b.end);
  const sections: Section[] = [{ heading: null, content: '' }];
  let fence: string | null = null;
  let at = 0;
  for (const line of body.split(/(?<=\n)/)) {
    const bare = line.replace(/\r?\n$/, '');
    const f = inBlock(at) ? null : /^\s*(```+|~~~+)/.exec(bare);
    if (f) fence = fence === null ? f[1] : bare.trim().startsWith(fence) ? null : fence;
    if (fence === null && !f && !inBlock(at) && /^#{2,3}[ \t]+\S/.test(bare)) sections.push({ heading: line, content: '' });
    else sections[sections.length - 1].content += line;
    at += line.length;
  }
  return sections;
}

export const joinSections = (sections: Section[]): string => sections.map((s) => (s.heading ?? '') + s.content).join('');

/** `### Follow ups:` and `## follow-ups` are the same heading. */
export const headingKey = (heading: string | null): string =>
  heading === null ? '' : heading.trim().replace(/^#+/, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
