// create-helenite --import-obsidian <source> <dest> [--rules rules.json] [--apply] [--force]
// Copies an Obsidian vault into a new Helenite vault with cleanup rules. It never writes to <source>: a dry run (the
// default) writes only <dest>/Import report.md; --apply copies the files, normalizes frontmatter and rewrites links.
// Guide: docs/dev/getting-started.md ("Importing an Obsidian vault") and this package's README.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve, sep } from 'node:path';

export const REPORT = 'Import report.md';
export const USAGE = 'Usage: node packages/create-helenite/bin.mjs --import-obsidian <source> <dest> [--rules rules.json] [--apply] [--force]';

export const DEFAULT_RULES = {
  skip: [
    '.obsidian/**', '.trash/**', '.git/**', '**/.DS_Store', '**/*.bak', '**/*.bak.*', '**/*.bak[0-9]*.*', '.smart-env/**',
    '.makemd/**', '**/.space/**', '**/.omc/**', '.claude/**', '.claudian/**', '.obsidian-backup*/**', '**/node_modules/**',
  ],
  skipEmpty: true,
  skipNames: ['Untitled*.md', 'Untitled*.base'],
  remap: [],
  frontmatter: { keyAliases: {}, unquote: true, valueAliases: {}, dropKeys: [] },
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** User rules over the defaults: arrays concatenate, objects merge key by key, anything else replaces. */
export function mergeRules(base, over) {
  if (Array.isArray(base) && Array.isArray(over)) return [...base, ...over];
  if (isObject(base) && isObject(over)) {
    const out = { ...base };
    for (const [k, v] of Object.entries(over)) out[k] = k in base ? mergeRules(base[k], v) : v;
    return out;
  }
  return over === undefined ? base : over;
}

function checkRules(rules) {
  const strings = (v, name) => {
    if (!Array.isArray(v) || v.some((s) => typeof s !== 'string')) throw new Error(`rules: ${name} must be an array of strings.`);
  };
  strings(rules.skip, 'skip');
  strings(rules.skipNames, 'skipNames');
  strings(rules.frontmatter.dropKeys, 'frontmatter.dropKeys');
  if (typeof rules.skipEmpty !== 'boolean') throw new Error('rules: skipEmpty must be true or false.');
  if (typeof rules.frontmatter.unquote !== 'boolean') throw new Error('rules: frontmatter.unquote must be true or false.');
  if (!Array.isArray(rules.remap)) throw new Error('rules: remap must be an array of { match, to }.');
  for (const r of rules.remap) {
    if (!isObject(r) || typeof r.match !== 'string' || typeof r.to !== 'string') throw new Error(`rules: each remap needs a string "match" and "to" (got ${JSON.stringify(r)}).`);
    try {
      r.re = new RegExp(r.match);
    } catch (e) {
      throw new Error(`rules: remap match ${JSON.stringify(r.match)} is not a valid regular expression: ${e.message}`);
    }
  }
  for (const k of ['keyAliases', 'valueAliases']) if (!isObject(rules.frontmatter[k])) throw new Error(`rules: frontmatter.${k} must be an object.`);
  return rules;
}

export function loadRules(file) {
  const user = file ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (!isObject(user)) throw new Error('rules: the file must hold a JSON object.');
  return checkRules(mergeRules(structuredClone(DEFAULT_RULES), user));
}

/** A glob over a vault-relative POSIX path: `**` spans folders (`**\/` also matches none), `*` and `?` stay in one, `[...]` is a class. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        re += '(?:.*/)?';
        i += 2;
      } else if (re.endsWith('/') && i + 2 === glob.length) {
        re = `${re.slice(0, -1)}(?:/.*)?`;
        i += 1;
      } else {
        re += '.*';
        i += 1;
      }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else if (c === '[' && glob.indexOf(']', i + 2) > i) {
      const end = glob.indexOf(']', i + 2);
      let body = glob.slice(i + 1, end).replace(/\\/g, '\\\\');
      if (body.startsWith('!')) body = `^${body.slice(1)}`;
      re += `[${body}]`;
      i = end;
    } else re += c.replace(/[.+^${}()|\\\]]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

const lower = (s) => s.toLowerCase();
const baseName = (p) => p.slice(p.lastIndexOf('/') + 1);
const dirOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const isMd = (p) => /\.md$/i.test(p);
const hidden = (rel) => rel.split('/').some((s) => s.startsWith('.'));

/** Files under `root` (vault-relative POSIX paths), pruning folders a `dir/**` skip glob covers. */
function walk(root, prune) {
  const files = [];
  const pruned = []; // { rel, rule, count }
  const symlinks = [];
  const count = (abs) => readdirSync(abs, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(join(abs, e.name)) : 1), 0);
  const visit = (abs, rel) => {
    const entries = readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      const a = join(abs, e.name);
      if (e.isSymbolicLink()) symlinks.push(r);
      else if (e.isDirectory()) {
        const rule = prune.find((p) => p.dir.test(r));
        if (rule) pruned.push({ rel: `${r}/`, rule: rule.glob, count: count(a) });
        else visit(a, r);
      } else if (e.isFile()) files.push(r);
    }
  };
  visit(root, '');
  return { files, pruned, symlinks };
}

/** Where Obsidian would send a link path from the note `from`, in `index` ({ byPath, byName }). */
export function resolveLink(index, linkpath, from, relativeFirst = false) {
  let lp = linkpath.trim().replace(/^\/+/, '');
  if (!lp) return null;
  const exact = (p) => index.byPath.get(lower(p)) ?? index.byPath.get(lower(`${p}.md`));
  if (relativeFirst || /^\.\.?\//.test(linkpath)) {
    const r = posix.normalize(posix.join(dirOf(from), linkpath));
    if (!r.startsWith('../')) {
      const hit = exact(r);
      if (hit) return { path: hit, ambiguous: false };
    }
    if (/^\.\.?\//.test(linkpath)) return null;
  }
  const hit = exact(lp);
  if (hit) return { path: hit, ambiguous: false };
  const key = lower(lp);
  const list = (index.byName.get(lower(baseName(lp))) ?? []).filter((p) => {
    const k = lower(p);
    return !lp.includes('/') || k.endsWith(`/${key}`) || k.endsWith(`/${key}.md`);
  });
  if (!list.length) return null;
  if (list.length === 1) return { path: list[0], ambiguous: false };
  const near = list.find((p) => dirOf(p) === dirOf(from));
  return { path: near ?? [...list].sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0], ambiguous: true };
}

export function buildIndex(paths) {
  const byPath = new Map();
  const byName = new Map();
  const add = (k, p) => {
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(p);
  };
  for (const p of paths) {
    if (!byPath.has(lower(p))) byPath.set(lower(p), p);
    const name = lower(baseName(p));
    add(name, p);
    if (isMd(p)) add(name.slice(0, -3), p);
  }
  return { byPath, byName };
}

/** Code (fenced blocks and inline code) is left alone: `fn` rewrites the prose between it. */
function mapProse(text, fn) {
  const out = [];
  let prose = [];
  let fence = null;
  const flush = () => {
    if (!prose.length) return;
    const chunk = prose.join('');
    // Inline code spans, single or multiple backticks, within a line.
    out.push(chunk.split(/(`+[^`\n]*?`+)/).map((part, i) => (i % 2 ? part : fn(part))).join(''));
    prose = [];
  };
  for (const line of text.split(/(?<=\n)/)) {
    const m = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      out.push(line);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length && !line.slice(m[0].length).trim()) fence = null;
    } else if (m) {
      flush();
      fence = m[1];
      out.push(line);
    } else prose.push(line);
  }
  flush();
  return out.join('');
}

const WIKILINK = /(!?)\[\[([^[\]\n]+?)\]\]/g;
const MDLINK = /(!?)\[([^[\]\n]*)\]\((<[^>\n]+>|[^()\s]+)(\s+"[^"\n]*")?\)/g;
const encodeMdPath = (p) => p.replace(/%/g, '%25').replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');

/**
 * Rewrites the links of the note `src` (moving to `dst`) whose target moved or that would resolve elsewhere after the
 * import. ctx: { srcIndex, dstIndex, destOf(srcPath) -> dstPath | undefined, reasonOf(srcPath) }.
 */
export function rewriteLinks(text, src, dst, ctx, { markdown = true } = {}) {
  const rewrites = [];
  const unresolved = [];
  const target = (linkpath, relativeFirst) => {
    const hit = resolveLink(ctx.srcIndex, linkpath, src, relativeFirst);
    if (!hit) return { missing: 'not found' };
    const to = ctx.destOf(hit.path);
    if (!to) return { missing: `target not imported (${ctx.reasonOf(hit.path)})` };
    // Intact: it finds the same file after the import, and is no more ambiguous than it was (an ambiguous link that
    // Obsidian picks the same way for stays as it is).
    const after = resolveLink(ctx.dstIndex, linkpath, dst, relativeFirst);
    return { to, intact: after && after.path === to && (!after.ambiguous || hit.ambiguous) };
  };
  const wiki = (all, bang, inner) => {
    const bar = inner.search(/\\?\|/);
    const head = bar < 0 ? inner : inner.slice(0, bar);
    const alias = bar < 0 ? '' : inner.slice(bar);
    const hash = head.indexOf('#');
    const linkpath = hash < 0 ? head : head.slice(0, hash);
    const sub = hash < 0 ? '' : head.slice(hash);
    if (!linkpath.trim()) return all;
    const t = target(linkpath, false);
    if (t.missing) {
      unresolved.push({ link: all, reason: t.missing });
      return all;
    }
    if (t.intact) return all;
    const keepMd = !isMd(t.to) || /\.md$/i.test(linkpath.trim());
    const full = keepMd ? t.to : t.to.slice(0, -3);
    const short = baseName(full);
    const byName = resolveLink(ctx.dstIndex, short, dst);
    const path = !linkpath.includes('/') && byName && !byName.ambiguous && byName.path === t.to ? short : full;
    const next = `${bang}[[${path}${sub}${alias}]]`;
    if (next !== all) rewrites.push({ from: all, to: next });
    return next;
  };
  const md = (all, bang, label, raw, title = '') => {
    const angle = raw.startsWith('<');
    let href = angle ? raw.slice(1, -1) : raw;
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) return all;
    const hash = href.indexOf('#');
    const sub = hash < 0 ? '' : href.slice(hash);
    href = hash < 0 ? href : href.slice(0, hash);
    let linkpath = href;
    if (!angle) {
      try {
        linkpath = decodeURIComponent(href);
      } catch {
        return all;
      }
    }
    const t = target(linkpath, true);
    if (t.missing) {
      unresolved.push({ link: all, reason: t.missing });
      return all;
    }
    if (t.intact) return all;
    let rel = posix.relative(dirOf(dst) || '.', t.to);
    if (isMd(t.to) && !/\.md$/i.test(linkpath)) rel = rel.slice(0, -3);
    const next = `${bang}[${label}](${angle ? `<${rel}>` : encodeMdPath(rel)}${sub}${title})`;
    if (next !== all) rewrites.push({ from: all, to: next });
    return next;
  };
  const out = mapProse(text, (chunk) => {
    let s = chunk.replace(WIKILINK, wiki);
    if (markdown) s = s.replace(MDLINK, md);
    return s;
  });
  return { text: out, rewrites, unresolved };
}

/** The frontmatter block (between the first two `---` lines), or null. */
export function splitFrontmatter(text) {
  const m = /^(\uFEFF?---[ \t]*\r?\n)([\s\S]*?\r?\n)?(---|\.\.\.)[ \t]*(\r?\n|$)/.exec(text);
  if (!m) return null;
  const body = m[2] ?? '';
  return { open: m[1], body, close: m[0].slice(m[1].length + body.length), rest: text.slice(m[0].length) };
}

const KEY_LINE = /^([^\s:#'"\-[\]{}][^:]*?)([ \t]*):([ \t]+.*|)$/;
const RESERVED = /^(?:true|false|yes|no|on|off|y|n|null|~|[-+]?(?:\.inf|\.nan)|[-+]?(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?|0x[0-9a-f]+|0o[0-7]+|\d{4}-\d{1,2}-\d{1,2}.*|\d+(?::\d+)+.*)$/i;
/** True when `s` reads back as the same string written plain (no quotes) in YAML. */
const plainSafe = (s) => s !== '' && s === s.trim() && !/^[-?:,[\]{}#&*!|>'"%@`]/.test(s) && !/: |:$| #|[\t\r\n]/.test(s) && !RESERVED.test(s);
const unquoted = (v) => {
  const m = /^"([^"\\]*)"$|^'((?:[^']|'')*)'$/.exec(v);
  return m ? (m[1] ?? m[2].replace(/''/g, "'")) : null;
};

/**
 * Minimal line edits to a note's frontmatter: key aliases, value aliases, unquoting plain scalars and dropping keys. The
 * YAML is never reserialized, so order, comments and everything not named stay as they were.
 */
export function normalizeFrontmatter(text, fm) {
  const parts = splitFrontmatter(text);
  const changes = [];
  if (!parts) return { text, changes };
  const eol = parts.body.includes('\r\n') ? '\r\n' : '\n';
  const lines = parts.body.split(/\r?\n/);
  const trailing = lines.at(-1) === '' ? lines.pop() : null;
  const keys = new Set(lines.map((l) => KEY_LINE.exec(l)?.[1]).filter(Boolean));
  const drop = new Set(fm.dropKeys);
  const out = [];
  let key = null; // the top-level key the current line belongs to
  let dropping = false;
  const valueEdit = (k, raw) => {
    const m = /^(\s*)(.*?)(\s*)$/.exec(raw);
    let v = m[2];
    const plain = unquoted(v) ?? v;
    const aliases = fm.valueAliases[k];
    if (aliases && Object.hasOwn(aliases, plain) && String(aliases[plain]) !== plain) {
      const to = String(aliases[plain]);
      changes.push({ kind: 'valueAlias', detail: `${k}: ${plain} -> ${to}` });
      return `${m[1]}${plainSafe(to) ? to : JSON.stringify(to)}${m[3]}`;
    }
    if (fm.unquote && unquoted(v) !== null && plainSafe(plain)) {
      changes.push({ kind: 'unquote', detail: `${k}: ${v} -> ${plain}` });
      v = plain;
    }
    return `${m[1]}${v}${m[3]}`;
  };
  for (const line of lines) {
    const m = KEY_LINE.exec(line);
    if (m) {
      let k = m[1];
      dropping = drop.has(k);
      if (dropping) {
        changes.push({ kind: 'dropKey', detail: k });
        continue;
      }
      const alias = fm.keyAliases[k];
      if (alias !== undefined && alias !== k) {
        if (keys.has(alias)) changes.push({ kind: 'keyAliasConflict', detail: `${k} kept: ${alias} is already set` });
        else {
          changes.push({ kind: 'keyAlias', detail: `${k} -> ${alias}` });
          keys.add(alias);
          k = alias;
        }
      }
      key = k;
      out.push(`${k}${m[2]}:${m[3] && !m[3].trimStart().startsWith('#') ? valueEdit(k, m[3]) : m[3]}`);
      continue;
    }
    if (dropping && (/^[\s-]/.test(line) || line === '')) continue;
    dropping = false;
    // A nested key: value aliases are for the top-level key's own values, not those of a mapping under it.
    if (/^\s+[^\s-][^:]*:(\s|$)/.test(line)) key = null;
    const item = /^(\s*-[ \t]+)(.*)$/.exec(line);
    out.push(item && !/^[[{#]/.test(item[2].trim()) ? `${item[1]}${valueEdit(key, item[2])}` : line);
  }
  if (!changes.some((c) => c.kind !== 'keyAliasConflict')) return { text, changes };
  if (trailing !== null) out.push(trailing);
  return { text: parts.open + out.join(eol) + parts.close + parts.rest, changes };
}

/** Obsidian community plugins in the vault: { id, name, version, enabled }. */
function plugins(source) {
  const dir = join(source, '.obsidian');
  let enabled = [];
  try {
    enabled = JSON.parse(readFileSync(join(dir, 'community-plugins.json'), 'utf8'));
  } catch {
    // no community-plugins.json, or not JSON: nothing is enabled
  }
  const found = new Map();
  if (existsSync(join(dir, 'plugins'))) {
    for (const e of readdirSync(join(dir, 'plugins'), { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      try {
        const m = JSON.parse(readFileSync(join(dir, 'plugins', e.name, 'manifest.json'), 'utf8'));
        found.set(m.id ?? e.name, { id: m.id ?? e.name, name: m.name ?? e.name, version: m.version ?? '', enabled: enabled.includes(m.id ?? e.name) });
      } catch {
        found.set(e.name, { id: e.name, name: e.name, version: '(no manifest.json)', enabled: enabled.includes(e.name) });
      }
    }
  }
  for (const id of Array.isArray(enabled) ? enabled : []) if (!found.has(id)) found.set(id, { id, name: id, version: '(not installed)', enabled: true });
  return [...found.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** The nearest existing ancestor's real path, with the rest appended (so a dest that does not exist yet compares). */
function realish(p) {
  const abs = resolve(p);
  let head = abs;
  const tail = [];
  while (!existsSync(head)) {
    tail.unshift(head.slice(dirname(head).length + 1));
    head = dirname(head);
  }
  return join(realpathSync(head), ...tail);
}
const inside = (child, parent) => child === parent || child.startsWith(parent.endsWith(sep) ? parent : parent + sep);
const utf8 = new TextDecoder('utf-8', { fatal: true });

/** Plans the import (and with apply, performs it). Returns the stats the report is written from. */
export function importObsidian({ source, dest, rules = loadRules(), apply = false, force = false }) {
  const started = Date.now();
  if (!existsSync(source) || !statSync(source).isDirectory()) throw new Error(`${source} is not a folder.`);
  const src = realpathSync(source);
  const out = realish(dest);
  if (inside(out, src) || inside(src, out)) throw new Error('<dest> must be outside <source> (and not hold it): the source is never written to.');
  if (existsSync(out) && !statSync(out).isDirectory()) throw new Error(`${dest} exists and is not a folder.`);
  if (apply && existsSync(out) && !force) {
    const other = readdirSync(out).filter((n) => n !== REPORT);
    if (other.length) throw new Error(`${dest} holds files (${other.slice(0, 3).join(', ')}${other.length > 3 ? ', …' : ''}). Pick an empty folder, or pass --force to write over it.`);
  }

  const skip = rules.skip.map((glob) => ({ glob, re: globToRegExp(glob) }));
  const prune = rules.skip.filter((g) => g.endsWith('/**')).map((glob) => ({ glob, dir: globToRegExp(glob.slice(0, -3)) }));
  const names = rules.skipNames.map((glob) => ({ glob, re: globToRegExp(glob) }));
  const walked = walk(src, prune);

  const skipped = new Map(); // rule -> [path]
  const skipOf = new Map(); // path -> rule
  const addSkip = (rule, path, n = 1) => {
    if (!skipped.has(rule)) skipped.set(rule, { count: 0, paths: [] });
    const s = skipped.get(rule);
    s.count += n;
    s.paths.push(path);
    skipOf.set(path, rule);
  };
  for (const p of walked.pruned) addSkip(`skip: ${p.rule}`, p.rel, p.count);
  for (const p of walked.symlinks) addSkip('symlink (not followed)', p);

  const texts = new Map(); // .md path -> text (valid UTF-8 only)
  const plan = []; // { src, dst }
  const remapped = [];
  const remapErrors = [];
  const collisions = [];
  const taken = new Map([[lower(REPORT), '(the import report)']]);
  for (const rel of walked.files) {
    const glob = skip.find((s) => s.re.test(rel)) ?? names.find((s) => s.re.test(baseName(rel)));
    if (glob) {
      addSkip(`${skip.includes(glob) ? 'skip' : 'skipNames'}: ${glob.glob}`, rel);
      continue;
    }
    if (isMd(rel)) {
      const buf = readFileSync(join(src, rel));
      let text = null;
      try {
        text = utf8.decode(buf);
      } catch {
        // not UTF-8: copied byte for byte, with no edits
      }
      if (rules.skipEmpty && (buf.length === 0 || (text !== null && !text.trim()))) {
        addSkip('skipEmpty', rel);
        continue;
      }
      if (text !== null) texts.set(rel, text);
    }
    let to = rel;
    const r = rules.remap.find((x) => x.re.test(rel));
    if (r) {
      const next = rel.replace(r.re, r.to).replace(/\/{2,}/g, '/').replace(/^\/+/, '');
      if (!next || next.endsWith('/') || next.split('/').some((s) => s === '..' || s === '.')) remapErrors.push({ path: rel, to: next, match: r.match });
      else if (next !== rel) {
        to = next;
        remapped.push({ from: rel, to });
      }
    }
    if (taken.has(lower(to))) {
      collisions.push({ path: rel, to, kept: taken.get(lower(to)) });
      skipOf.set(rel, `collision with ${taken.get(lower(to))}`);
      continue;
    }
    taken.set(lower(to), rel);
    plan.push({ src: rel, dst: to });
  }

  const destOf = new Map(plan.map((p) => [p.src, p.dst]));
  const ctx = {
    srcIndex: buildIndex(walked.files.filter((p) => !hidden(p))),
    dstIndex: buildIndex(plan.map((p) => p.dst).filter((p) => !hidden(p))),
    destOf: (p) => destOf.get(p),
    reasonOf: (p) => skipOf.get(p) ?? 'skipped',
  };
  const fmChanges = new Map(); // kind -> { count, samples }
  const linkRewrites = [];
  const unresolved = [];
  const edited = new Map(); // src -> new text
  let notesEdited = 0;
  for (const { src: rel, dst } of plan) {
    const text = texts.get(rel);
    if (text === undefined) continue;
    const fm = normalizeFrontmatter(text, rules.frontmatter);
    if (fm.text !== text) notesEdited++;
    for (const c of fm.changes) {
      if (!fmChanges.has(c.kind)) fmChanges.set(c.kind, { count: 0, samples: [] });
      const e = fmChanges.get(c.kind);
      e.count++;
      if (e.samples.length < 30) e.samples.push(`${rel}: ${c.detail}`);
    }
    const parts = splitFrontmatter(fm.text);
    const head = parts ? rewriteLinks(parts.open + parts.body + parts.close, rel, dst, ctx, { markdown: false }) : { text: '', rewrites: [], unresolved: [] };
    const body = rewriteLinks(parts ? parts.rest : fm.text, rel, dst, ctx);
    for (const r of [...head.rewrites, ...body.rewrites]) linkRewrites.push({ path: rel, ...r });
    for (const u of [...head.unresolved, ...body.unresolved]) unresolved.push({ path: rel, ...u });
    const next = head.text + body.text;
    if (next !== text) edited.set(rel, next);
  }

  const stats = {
    source: src, dest: out, apply, started, scanned: walked.files.length + walked.pruned.reduce((n, p) => n + p.count, 0) + walked.symlinks.length,
    plan, notes: plan.filter((p) => isMd(p.src)).length, skipped, remapped, remapErrors, collisions, fmChanges,
    notesEdited,
    linkRewrites, unresolved, plugins: plugins(src), bytes: 0,
  };

  if (apply) {
    for (const { src: rel, dst } of plan) {
      const from = join(src, rel);
      const to = join(out, dst);
      mkdirSync(dirname(to), { recursive: true });
      if (edited.has(rel)) writeFileSync(to, edited.get(rel));
      else copyFileSync(from, to);
      const st = lstatSync(from);
      utimesSync(to, st.atime, st.mtime);
      stats.bytes += statSync(to).size;
    }
  } else for (const { src: rel } of plan) stats.bytes += statSync(join(src, rel)).size;
  stats.ms = Date.now() - started;
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, REPORT), report(stats));
  return stats;
}

const code = (s) => (s.includes('`') ? `\`\` ${s} \`\`` : `\`${s}\``);
const cell = (s) => String(s).replace(/\|/g, '\\|');
const size = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1e3)} KB`);

export function report(s) {
  const skippedCount = [...s.skipped.values()].reduce((n, x) => n + x.count, 0);
  const fmCount = [...s.fmChanges.entries()].filter(([k]) => k !== 'keyAliasConflict').reduce((n, [, x]) => n + x.count, 0);
  const L = [
    '# Import report',
    '',
    `${s.apply ? 'Imported' : 'Dry run (nothing copied; run again with --apply)'}: ${code(s.source)} to ${code(s.dest)}, ${new Date(s.started).toISOString()}, in ${(s.ms / 1000).toFixed(1)} s.`,
    '',
    '## Totals',
    '',
    '| | Count |',
    '| --- | --- |',
    `| Files scanned | ${s.scanned} |`,
    `| ${s.apply ? 'Copied' : 'To copy'} | ${s.plan.length} (${s.notes} notes, ${s.plan.length - s.notes} other files, ${size(s.bytes)}) |`,
    `| Skipped | ${skippedCount} |`,
    `| Remapped | ${s.remapped.length} |`,
    `| Frontmatter changes | ${fmCount} in ${s.notesEdited} notes |`,
    `| Link rewrites | ${s.linkRewrites.length} |`,
    `| Unresolved links | ${s.unresolved.length} |`,
    `| Collisions | ${s.collisions.length} |`,
    `| Community plugins | ${s.plugins.length} (${s.plugins.filter((p) => p.enabled).length} enabled) |`,
    '',
    '## Skipped',
    '',
  ];
  if (!s.skipped.size) L.push('Nothing.', '');
  for (const [rule, x] of [...s.skipped.entries()].sort((a, b) => b[1].count - a[1].count)) {
    L.push(`### ${rule.replace(/^(skip(?:Names)?): (.*)$/, (_, k, g) => `${k}: ${code(g)}`)} (${x.count})`, '');
    for (const p of x.paths.slice(0, 20)) L.push(`- ${code(p)}`);
    if (x.paths.length > 20) L.push(`- … and ${x.paths.length - 20} more`);
    L.push('');
  }
  L.push(`## Remapped (${s.remapped.length})`, '');
  for (const r of s.remapped.slice(0, 30)) L.push(`- ${code(r.from)} → ${code(r.to)}`);
  if (s.remapped.length > 30) L.push(`- … and ${s.remapped.length - 30} more`);
  for (const r of s.remapErrors) L.push(`- Not remapped (the result ${code(r.to)} is not a file path): ${code(r.path)}, rule ${code(r.match)}`);
  if (!s.remapped.length && !s.remapErrors.length) L.push('Nothing.');
  L.push('', `## Frontmatter changes (${fmCount})`, '');
  if (!s.fmChanges.size) L.push('Nothing.');
  for (const [kind, x] of s.fmChanges) {
    L.push(`### ${kind} (${x.count})`, '');
    for (const d of x.samples) L.push(`- ${code(d)}`);
    if (x.count > x.samples.length) L.push(`- … and ${x.count - x.samples.length} more`);
    L.push('');
  }
  L.push('', `## Link rewrites (${s.linkRewrites.length})`, '');
  for (const r of s.linkRewrites.slice(0, 30)) L.push(`- ${code(r.path)}: ${code(r.from)} → ${code(r.to)}`);
  if (s.linkRewrites.length > 30) L.push(`- … and ${s.linkRewrites.length - 30} more`);
  if (!s.linkRewrites.length) L.push('Nothing.');
  L.push('', `## Unresolved links (${s.unresolved.length})`, '', 'Left as they are. Obsidian also shows a link to a note that does not exist yet as unresolved.', '');
  for (const u of s.unresolved.slice(0, 50)) L.push(`- ${code(u.path)}: ${code(u.link)} (${u.reason})`);
  if (s.unresolved.length > 50) L.push(`- … and ${s.unresolved.length - 50} more`);
  L.push('', `## Collisions (${s.collisions.length})`, '', 'Two files would land on one path (compared without case); the first is kept.', '');
  for (const c of s.collisions) L.push(`- ${code(c.path)} → ${code(c.to)}: kept ${code(c.kept)}`);
  if (!s.collisions.length) L.push('Nothing.');
  L.push('', `## Obsidian community plugins (${s.plugins.length})`, '');
  if (s.plugins.length) {
    L.push('| Plugin | Id | Version | Enabled |', '| --- | --- | --- | --- |');
    for (const p of s.plugins) L.push(`| ${cell(p.name)} | ${code(cell(p.id))} | ${cell(p.version)} | ${p.enabled ? 'yes' : 'no'} |`);
  } else L.push('None found.');
  L.push('');
  return L.join('\n');
}

/** The CLI: `argv` without node and the script. Returns the exit code. */
export function main(argv) {
  const opts = { positional: [], rules: null, apply: false, force: false };
  try {
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === '--import-obsidian') continue;
      if (a === '-h' || a === '--help') {
        console.log(USAGE);
        return 0;
      }
      if (a === '--apply') opts.apply = true;
      else if (a === '--force') opts.force = true;
      else if (a === '--rules' || a.startsWith('--rules=')) {
        opts.rules = a.includes('=') ? a.slice(8) : argv[++i];
        if (!opts.rules) throw new Error(`--rules needs a file.\n${USAGE}`);
      } else if (a.startsWith('-')) throw new Error(`unknown option ${a}.\n${USAGE}`);
      else opts.positional.push(a);
    }
    if (opts.positional.length !== 2) throw new Error(`name the source vault and the destination folder.\n${USAGE}`);
    const [source, dest] = opts.positional;
    const s = importObsidian({ source, dest, rules: loadRules(opts.rules), apply: opts.apply, force: opts.force });
    const skippedCount = [...s.skipped.values()].reduce((n, x) => n + x.count, 0);
    console.log(`${s.apply ? 'Imported' : 'Dry run:'} ${s.plan.length} files (${s.notes} notes), skipped ${skippedCount}, remapped ${s.remapped.length}, ${s.linkRewrites.length} link rewrites, ${s.unresolved.length} unresolved links, ${s.collisions.length} collisions.`);
    console.log(`Report: ${join(s.dest, REPORT)}${s.apply ? '' : '\nNothing was copied. Run again with --apply to import.'}`);
    return 0;
  } catch (e) {
    console.error(`create-helenite: ${e.message}`);
    return 1;
  }
}
