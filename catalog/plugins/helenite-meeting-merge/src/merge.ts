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

/** Which marker block wins when both notes have it: a filled one over an empty one, then the longer one. */
const loserWins = (s: Block, l: Block): boolean => !isEmptyBlock(l) && (isEmptyBlock(s) || l.inner.trim().length > s.inner.trim().length);

const lineKey = (line: string): string => line.trim().replace(/\s+/g, ' ');

interface Chunk {
  text: string;
  /** A marker block or a code fence: kept or dropped whole, never line by line. */
  atomic: boolean;
}

/** Text cut into lines, with each marker block and each fenced code block as one piece. */
function chunks(text: string): Chunk[] {
  const out: Chunk[] = [];
  const pushLines = (part: string) => {
    let fence: string[] | null = null;
    let mark = '';
    for (const line of part.split('\n')) {
      const f = /^\s*(```+|~~~+)/.exec(line);
      if (fence) {
        fence.push(line);
        if (f && line.trim().startsWith(mark)) {
          out.push({ text: fence.join('\n'), atomic: true });
          fence = null;
        }
      } else if (f) {
        fence = [line];
        mark = f[1];
      } else out.push({ text: line, atomic: false });
    }
    if (fence) out.push({ text: fence.join('\n'), atomic: true });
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

/** Adds what `extra` has that `target` lacks to the end of `target`'s text, before its trailing blank lines. */
function appendUnique(target: string, extra: string, skipTitle: boolean): string {
  const have = new Set(target.split('\n').map(lineKey));
  const hasTitle = /^#[ \t]/m.test(target);
  const add: string[] = [];
  for (const c of chunks(extra)) {
    if (c.atomic) {
      if (!target.includes(c.text.trim())) add.push(c.text);
      continue;
    }
    const k = lineKey(c.text);
    if (!k) add.push('');
    else if (skipTitle && hasTitle && /^#[ \t]/.test(c.text.trim())) continue;
    else if (!have.has(k)) {
      have.add(k);
      add.push(c.text);
    }
  }
  const text = add.join('\n').replace(/^\n+|\n+$/g, '').replace(/\n{3,}/g, '\n\n');
  if (!text.trim()) return target;
  const tail = /\n*$/.exec(target)![0];
  const head = target.slice(0, target.length - tail.length);
  return `${head}${head ? '\n' : ''}${text}${tail.length ? tail : '\n'}`;
}

/** Where a marker block of this name is in the sections, if anywhere. */
function locate(sections: Section[], name: string): { index: number; block: Block } | null {
  for (let i = 0; i < sections.length; i++) {
    const block = findBlocks(sections[i].content).find((b) => b.name === name);
    if (block) return { index: i, block };
  }
  return null;
}

/**
 * The survivor's body with the loser's added. Marker blocks both have keep the filled or longer one; a block only the
 * loser has comes with its section. Sections both have get the loser's lines the survivor lacks; sections only the loser
 * has are added at the end. Nothing the loser's human-written sections say is lost.
 */
export function mergeBodies(survivor: string, loser: string): string {
  const sections = splitSections(survivor);
  for (const ls of splitSections(loser)) {
    let content = ls.content;
    const blocks = findBlocks(content);
    for (let i = blocks.length - 1; i >= 0; i--) {
      const lb = blocks[i];
      const found = locate(sections, lb.name);
      if (!found) continue;
      const target = sections[found.index];
      if (loserWins(found.block, lb)) target.content = replaceInner(target.content, found.block, lb.inner);
      content = content.slice(0, lb.start) + content.slice(lb.end);
    }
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

/**
 * `text` with every link to the loser pointed at the survivor: wikilinks and embeds (keeping a heading or block
 * reference and an alias) and markdown links. `isLoser` says whether a link target resolves to the loser.
 */
export function rewriteLinks(text: string, isLoser: (target: string) => boolean, to: LinkTargets): string {
  let out = text.replace(/(!?)\[\[([^\]|#^\n]+)((?:#|\^)[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g, (all, bang: string, target: string, sub = '', alias = '') =>
    isLoser(target.trim()) ? `${bang}[[${to.wiki}${sub}${alias}]]` : all,
  );
  out = out.replace(/(!?\[[^\]\n]*\]\()(<[^>\n]+>|[^)\s]+)(\))/g, (all, open: string, raw: string, close: string) => {
    const bare = raw.replace(/^<|>$/g, '');
    const hash = bare.indexOf('#');
    const path = hash < 0 ? bare : bare.slice(0, hash);
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || !/\.md$/i.test(path)) return all;
    let decoded = path;
    try {
      decoded = decodeURI(path);
    } catch {
      return all;
    }
    if (!isLoser(decoded)) return all;
    const sub = hash < 0 ? '' : bare.slice(hash);
    return `${open}${raw.startsWith('<') ? `<${to.markdown}${sub}>` : `${encodeURI(to.markdown)}${sub}`}${close}`;
  });
  return out;
}
