// Pure conversion from a Mintlify docs folder (docs.json and .mdx pages) to what Starlight reads. No file access here, so
// the repository's tests cover it without installing Astro. convert.mjs does the reading and writing.

/** The names a page may use, each a wrapper in src/components over one of Starlight's parts. */
export const COMPONENTS = ['Card', 'CardGroup', 'Demo', 'Frame', 'Note', 'Step', 'Steps', 'Tab', 'Tabs', 'Tip', 'Warning'];

/** The import line a converted page starts with. `@mintlify` is an alias set in astro.config.mjs. */
export const IMPORT_LINE = `import { ${COMPONENTS.join(', ')} } from '@mintlify';`;

/** Every page id in docs.json, in reading order. */
export function pageIds(docs) {
  const out = [];
  const walk = (pages) => {
    for (const p of pages ?? []) {
      if (typeof p === 'string') out.push(p);
      else walk(p.pages);
    }
  };
  for (const tab of tabsOf(docs)) for (const group of tab.groups ?? []) walk(group.pages);
  return out;
}

/** Mintlify allows navigation with or without tabs. Without, the groups become one unnamed tab. */
function tabsOf(docs) {
  const nav = docs.navigation ?? {};
  if (nav.tabs) return nav.tabs;
  return nav.groups ? [{ tab: '', groups: nav.groups }] : [];
}

/** A page id as the address Starlight gives it: `write/index` is served at `write`. */
export function slugOf(id) {
  const slug = id.replace(/(^|\/)index$/, '');
  return slug.replace(/\/$/, '');
}

/**
 * Starlight's sidebar. It has no section tabs, so each tab becomes a top-level group: the first is open, the others
 * fold until one of their pages is open. Nested groups stay nested.
 */
export function sidebarOf(docs) {
  const items = (pages) => (pages ?? []).map((p) => (typeof p === 'string' ? { slug: slugOf(p) } : { label: p.group, items: items(p.pages) }));
  const groups = (tab) => (tab.groups ?? []).map((g) => ({ label: g.group, items: items(g.pages) }));
  const tabs = tabsOf(docs);
  if (tabs.length === 1 && !tabs[0].tab) return groups(tabs[0]);
  return tabs.map((tab, i) => ({ label: tab.tab, collapsed: i > 0, items: groups(tab) }));
}

/** Links to `/section/index` point at `/section/`, where Starlight serves that page. */
function fixLinks(line) {
  return line
    .replace(/\]\((\/[^)#\s]*?)\/index(#[^)\s]*)?\)/g, (_, path, hash = '') => `](${path}/${hash})`)
    .replace(/href="(\/[^"#]*?)\/index(#[^"]*)?"/g, (_, path, hash = '') => `href="${path}/${hash}"`);
}

/** Mintlify titles a code block with the words after its language (```yaml app.md). Expressive Code wants title="app.md". */
function fixFenceMeta(info) {
  const [lang, ...rest] = info.trim().split(/\s+/);
  const meta = rest.join(' ');
  if (!lang || !meta || /[={"']/.test(meta)) return info;
  return `${lang} title="${meta}"`;
}

/**
 * One page, ready for Starlight: the same words with the import line under the frontmatter. Outside code blocks, links
 * to index pages are fixed. A code block's title is rewritten; its body, and any block nested in a longer fence, is kept
 * as written.
 */
export function convertPage(source) {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) {
      out.push(...lines.slice(0, end + 1), '', IMPORT_LINE);
      i = end + 1;
    }
  }
  if (!out.length) out.push(IMPORT_LINE, '');
  let fence = null; // the marker that closes the open block, such as ``` or ````
  for (; i < lines.length; i++) {
    const line = lines[i];
    const m = /^(\s*)(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (m && m[2][0] === fence[0] && m[2].length >= fence.length && !m[3].trim()) fence = null;
      out.push(line);
    } else if (m) {
      fence = m[2];
      out.push(`${m[1]}${m[2]}${fixFenceMeta(m[3])}`);
    } else {
      out.push(fixLinks(line));
    }
  }
  return out.join('\n');
}

/**
 * Starlight's accent colours from the one primary colour in docs.json, mixed for each theme. Generated so the colour is
 * written in one place, the docs' own settings.
 */
export function accentCss(primary) {
  if (!primary) return '';
  const mix = (other, share) => `color-mix(in srgb, ${primary} ${share}%, ${other})`;
  return [
    ':root {',
    `  --sl-color-accent-low: ${mix('black', 35)};`,
    `  --sl-color-accent: ${primary};`,
    `  --sl-color-accent-high: ${mix('white', 35)};`,
    '}',
    ":root[data-theme='light'] {",
    `  --sl-color-accent-low: ${mix('white', 20)};`,
    `  --sl-color-accent: ${primary};`,
    `  --sl-color-accent-high: ${mix('black', 55)};`,
    '}',
    '',
  ].join('\n');
}

/** A plain round mark in the primary colour, so the tab has an icon and the page asks for no missing file. */
export function faviconSvg(primary) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="${primary || 'currentColor'}"/></svg>\n`;
}
