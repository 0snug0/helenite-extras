// Samples page structure for learning mode: a URL pattern, the title, headings, byline and structured-data names, and the label
// of a clicked control. It never reads a field value, a password, typed text, or anything inside a form or editable element.
import { LEARN, looksSecret, sectionOf, type Sample } from '@helenite/usage-schema';

const PRIVATE = 'input, textarea, select, option, form, [contenteditable]:not([contenteditable="false"]), [type=password]';
const MAX_SEGMENTS = 6;

/** A URL's path with ids and numbers turned into :id and long slugs into :slug, plus the query's keys (never values). */
export function urlPattern(href: string): string {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return '/';
  }
  const segs = u.pathname.split('/').filter(Boolean).slice(0, MAX_SEGMENTS).map((s) => {
    if (/\d/.test(s) || /^[0-9a-f]{8,}$/i.test(s)) return ':id';
    if (s.split('-').length >= 3 || s.length > 24) return ':slug';
    return s.toLowerCase();
  });
  const keys = [...new Set([...u.searchParams.keys()])].sort().slice(0, 5);
  return `/${segs.join('/')}${keys.length ? `?${keys.join('&')}` : ''}`.slice(0, 200);
}

const clip = (s: string | null | undefined, max: number = LEARN.maxLabel): string => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const inPrivate = (el: Element | null): boolean => !!el?.closest?.(PRIVATE);

function ldNames(doc: Document): { type?: string; headline?: string } {
  for (const s of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    try {
      const j = JSON.parse(s.textContent ?? '');
      const o = Array.isArray(j) ? j[0] : j?.['@graph']?.[0] ?? j;
      const type = Array.isArray(o?.['@type']) ? o['@type'][0] : o?.['@type'];
      const headline = o?.headline ?? o?.name;
      return { type: typeof type === 'string' ? type : undefined, headline: typeof headline === 'string' ? headline : undefined };
    } catch {
      // Not JSON; try the next block.
    }
  }
  return {};
}

/** The fields of a page by key: `title`, `h1`, `h2`, `author`, `og:type`, `ld:type`, `ld:headline`. Empty ones are left out. */
export function pageFields(doc: Document): Record<string, string> {
  const text = (sel: string) => {
    const el = Array.from(doc.querySelectorAll(sel)).find((e) => !inPrivate(e));
    return clip(el?.textContent);
  };
  const ld = ldNames(doc);
  const all: Record<string, string> = {
    title: clip(doc.title),
    h1: text('h1'),
    h2: text('h2'),
    author: text('a[rel~=author], [rel~=author]') || clip(doc.querySelector('meta[name=author]')?.getAttribute('content')),
    'og:type': clip(doc.querySelector('meta[property="og:type"]')?.getAttribute('content'), 40),
    'ld:type': clip(ld.type, 40),
    'ld:headline': clip(ld.headline),
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v));
}

/** A page sample, or null when it has nothing or any value looks like a secret (the whole sample is then dropped). */
export function pageSample(doc: Document, href: string): Sample | null {
  const f = pageFields(doc);
  if (!Object.keys(f).length || Object.values(f).some(looksSecret)) return null;
  return { k: 'page', p: urlPattern(href), f };
}

/** The control a click landed on and its short label; null for a click in a form or editable element or on an unlabelled thing. */
export function clickTarget(target: EventTarget | null): { el: Element; label: string; tag: string } | null {
  const start = target instanceof Element ? target : null;
  if (!start || inPrivate(start)) return null;
  const el = start.closest('button, a, [role=button], [role=tab], [role=menuitem], summary');
  if (!el || inPrivate(el)) return null;
  const label = clip(el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent, 40);
  if (!label || looksSecret(label)) return null;
  return { el, label, tag: el.localName };
}

export function clickSample(target: EventTarget | null, href: string): Sample | null {
  const t = clickTarget(target);
  return t ? { k: 'click', p: urlPattern(href), label: t.label, tag: t.tag } : null;
}

/** Values of the enabled fields for a page, for an active profile; `section` comes from the URL pattern. */
export function itemFields(doc: Document, href: string, keys: string[]): Record<string, string> {
  const f = { ...pageFields(doc) };
  const sec = sectionOf(urlPattern(href));
  if (sec) f.section = sec;
  return Object.fromEntries(Object.entries(f).filter(([k, v]) => keys.includes(k) && !looksSecret(v)));
}
