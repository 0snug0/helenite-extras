// Merging two notes of one meeting into one, as text. main.ts reads the files, calls these and writes the result.
import { findBlocks, headingKey, isEmptyBlock, joinSections, replaceInner, splitSections, type Block, type Section } from './markdown';
import { linkTarget, type MeetingNote } from './match';

/** The note that stays: the one with an event id, then the one with more attendees, then the older one. */
export function chooseSurvivor<T extends Pick<MeetingNote, 'path' | 'eventId' | 'attendees' | 'ctime'>>(a: T, b: T): { survivor: T; loser: T } {
  const pick = (first: boolean) => (first ? { survivor: a, loser: b } : { survivor: b, loser: a });
  if (!!a.eventId !== !!b.eventId) return pick(!!a.eventId);
  if (a.attendees.length !== b.attendees.length) return pick(a.attendees.length > b.attendees.length);
  if (a.ctime && b.ctime && a.ctime !== b.ctime) return pick(a.ctime < b.ctime);
  return pick(a.path <= b.path);
}

const blank = (v: unknown): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
const itemKey = (v: unknown): string => (typeof v === 'string' ? linkTarget(v) : JSON.stringify(v));

function union(a: unknown[], b: unknown[]): unknown[] {
  const out = [...a];
  const seen = new Set(a.map(itemKey));
  for (const v of b) {
    if (blank(v) || seen.has(itemKey(v))) continue;
    seen.add(itemKey(v));
    out.push(v);
  }
  return out;
}

/** Both notes' properties: the survivor's value wins, the loser fills what is missing, and lists are joined. */
export function mergeFrontmatter(survivor: Record<string, unknown>, loser: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...survivor };
  for (const [key, value] of Object.entries(loser)) {
    const cur = out[key];
    if (blank(cur)) {
      if (!blank(value) || !(key in out)) out[key] = value;
    } else if (Array.isArray(cur)) out[key] = union(cur, Array.isArray(value) ? value : [value]);
  }
  return out;
}

const lineKey = (line: string): string => line.trim().replace(/\s+/g, ' ');
const blockKey = (inner: string): string => inner.split('\n').map(lineKey).filter(Boolean).join('\n');

interface Chunk {
  text: string;
  /** A marker block or a code fence: kept or dropped whole, by its exact text. */
  atomic: boolean;
}

const LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])[ \t]/;
const indentOf = (line: string): number => /^\s*/.exec(line)![0].length;
const isTableLine = (line: string): boolean => line.trim().startsWith('|');

/**
 * Text cut into units: each marker block and each fenced code block, each list item with the lines indented under it,
 * each table (its run of `|` lines), and every other line on its own.
 */
function chunks(text: string): Chunk[] {
  const out: Chunk[] = [];
  const pushLines = (part: string) => {
    const lines = part.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const f = /^\s*(```+|~~~+)/.exec(line);
      if (f) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim().startsWith(f[1])) j++;
        out.push({ text: lines.slice(i, j + 1).join('\n'), atomic: true });
        i = j;
        continue;
      }
      let j = i + 1;
      const item = LIST_ITEM.exec(line);
      if (item) while (j < lines.length && lines[j].trim() && indentOf(lines[j]) > item[1].length) j++;
      else if (isTableLine(line)) while (j < lines.length && isTableLine(lines[j])) j++;
      out.push({ text: lines.slice(i, j).join('\n'), atomic: false });
      i = j - 1;
    }
  };
  let at = 0;
  for (const b of findBlocks(text)) {
    pushLines(text.slice(at, b.start));
    out.push({ text: text.slice(b.start, b.end), atomic: true });
    at = b.end;
  }
  pushLines(text.slice(at));
  return out;
}

/**
 * Adds the units of `extra` that `target` lacks to the end of `target`'s text, before its trailing blank lines. A unit
 * counts as present only when the survivor has all its lines in a row; a unit `extra` repeats is kept each time.
 */
function appendUnique(target: string, extra: string, skipTitle: boolean): string {
  const have = `\n${target.split('\n').map(lineKey).join('\n')}\n`;
  const hasTitle = /^#[ \t]/m.test(target);
  const add: string[] = [];
  for (const c of chunks(extra)) {
    if (c.atomic) {
      if (!target.includes(c.text.trim())) add.push(c.text);
      continue;
    }
    const k = c.text.split('\n').map(lineKey).join('\n');
    if (!k) add.push('');
    else if (skipTitle && hasTitle && /^#[ \t]/.test(c.text.trim())) continue;
    else if (!have.includes(`\n${k}\n`)) add.push(c.text);
  }
  const text = add.join('\n').replace(/^\n+|\n+$/g, '').replace(/\n{3,}/g, '\n\n');
  if (!text.trim()) return target;
  const tail = /\n*$/.exec(target)![0];
  const head = target.slice(0, target.length - tail.length);
  return `${head}${head ? '\n' : ''}${text}${tail.length ? tail : '\n'}`;
}

/** The section holding the first marker block of this name, if any, and that section's blocks of the name. */
function locate(sections: Section[], name: string): { index: number; blocks: Block[] } | null {
  for (let i = 0; i < sections.length; i++) {
    const blocks = findBlocks(sections[i].content).filter((b) => b.name === name);
    if (blocks.length) return { index: i, blocks };
  }
  return null;
}

/**
 * The survivor's body with the loser's added. A marker block both have: an empty one is filled from the other; two filled
 * ones that differ are both kept, the loser's as `<!-- BEGIN X (merged) -->` right after the survivor's. A block only the
 * loser has comes with its section. Sections both have get the loser's list items, tables and lines the survivor lacks;
 * sections only the loser has are added at the end. Nothing the loser's human-written sections say is lost.
 */
export function mergeBodies(survivor: string, loser: string): string {
  const sections = splitSections(survivor);
  for (const ls of splitSections(loser)) {
    const blocks = findBlocks(ls.content);
    const moved: Block[] = [];
    for (const lb of blocks) {
      const found = locate(sections, lb.name);
      if (!found) continue;
      moved.push(lb);
      if (isEmptyBlock(lb) || found.blocks.some((b) => blockKey(b.inner) === blockKey(lb.inner))) continue;
      const target = sections[found.index];
      const empty = found.blocks.find(isEmptyBlock);
      if (empty) {
        target.content = replaceInner(target.content, empty, lb.inner);
        continue;
      }
      const after = found.blocks[found.blocks.length - 1].end;
      const copy = `<!-- BEGIN ${lb.name} (merged) -->\n${lb.inner.replace(/^\n+|\s+$/g, '')}\n<!-- END ${lb.name} (merged) -->`;
      target.content = `${target.content.slice(0, after)}\n${copy}${target.content.slice(after)}`;
    }
    let content = ls.content;
    for (const lb of moved.reverse()) content = content.slice(0, lb.start) + content.slice(lb.end);
    const same = sections.find((s) => headingKey(s.heading) === headingKey(ls.heading) && (s.heading === null) === (ls.heading === null));
    if (same) {
      same.content = appendUnique(same.content, content, ls.heading === null);
      continue;
    }
    if (!content.trim() && ls.heading !== null && blocks.length) continue; // its blocks were all merged into others
    if (!content.trim() && ls.heading === null) continue;
    const last = sections[sections.length - 1];
    const lastText = (last.heading ?? '') + last.content;
    if (lastText && !lastText.endsWith('\n\n')) last.content += lastText.endsWith('\n') ? '\n' : '\n\n';
    const heading = ls.heading && !ls.heading.endsWith('\n') ? `${ls.heading}\n` : ls.heading;
    sections.push({ heading, content: content.endsWith('\n') || !content ? content : `${content}\n` });
  }
  return joinSections(sections);
}

export interface LinkTargets {
  /** The survivor as a wikilink target (`Note` or `Folder/Note`), for the file being rewritten. */
  wiki: string;
  /** The survivor as a markdown link target, with `.md`. */
  markdown: string;
}

/** `text` with `fn` applied to everything outside code: fenced code blocks and inline code spans are left as they are. */
function outsideCode(text: string, fn: (prose: string) => string): string {
  const inline = (prose: string) => prose.split(/((?<!`)(`+)(?!`)[^\n]*?(?<!`)\2(?!`))/).map((part, i) => (i % 3 === 0 ? fn(part) : i % 3 === 1 ? part : '')).join('');
  let out = '';
  let prose = '';
  let fence: string | null = null;
  for (const line of text.split(/(?<=\n)/)) {
    const f = /^\s*(```+|~~~+)/.exec(line);
    if (fence === null && !f) {
      prose += line;
      continue;
    }
    if (fence === null) {
      out += inline(prose);
      prose = '';
      fence = f![1];
    } else if (f && line.trim().startsWith(fence)) fence = null;
    out += line;
  }
  return out + inline(prose);
}

/**
 * `text` with each markdown link and embed outside code that `fn` gives a new path for rewritten to it. `fn` gets every
 * target that is a path (no scheme), decoded and with `#...` cut off; null leaves the link as it is. merge() uses it to
 * keep the loser's relative links working from the survivor's folder.
 */
export function rebaseLinks(text: string, fn: (path: string) => string | null): string {
  return outsideCode(text, (prose) =>
    prose.replace(/(!?\[[^\]\n]*\]\()(<[^>\n]+>|[^)\s]+)(\))/g, (all, open: string, raw: string, close: string) => {
      const bare = raw.replace(/^<|>$/g, '');
      const hash = bare.indexOf('#');
      const path = hash < 0 ? bare : bare.slice(0, hash);
      if (!path || /^[a-z][a-z0-9+.-]*:/i.test(path)) return all;
      let decoded = path;
      try {
        decoded = decodeURI(path);
      } catch {
        return all;
      }
      const next = fn(decoded);
      if (next === null) return all;
      const sub = hash < 0 ? '' : bare.slice(hash);
      return `${open}${raw.startsWith('<') ? `<${next}${sub}>` : `${encodeURI(next)}${sub}`}${close}`;
    }),
  );
}

/**
 * `text` with every link to the loser pointed at the survivor: wikilinks and embeds (keeping a heading or block
 * reference and an alias, and a table's escaped `\|`) and markdown links, outside code. `isLoser` says whether a link
 * target resolves to the loser.
 */
export function rewriteLinks(text: string, isLoser: (target: string) => boolean, to: LinkTargets): string {
  const out = outsideCode(text, (prose) =>
    prose.replace(/(!?)\[\[([^\]|#^\n]+?)((?:#|\^)[^\]|\n]*?)?(\\?\|[^\]\n]*)?\]\]/g, (all, bang: string, target: string, sub = '', alias = '') =>
      isLoser(target.trim()) ? `${bang}[[${to.wiki}${sub}${alias}]]` : all,
    ),
  );
  return rebaseLinks(out, (path) => (/\.md$/i.test(path) && isLoser(path) ? to.markdown : null));
}

/** The relative path from the note at `fromNote` to the file at `toPath`, both vault paths. */
export function relativePath(fromNote: string, toPath: string): string {
  const from = fromNote.split('/').slice(0, -1);
  const to = toPath.split('/');
  let i = 0;
  while (i < from.length && i < to.length - 1 && from[i] === to[i]) i++;
  return [...from.slice(i).map(() => '..'), ...to.slice(i)].join('/');
}
