// The scorer: pure functions from samples to a profile. No network, no model, no clock except the `now` it is given.
// Rules (thresholds are in LEARN): keep a field present in enough samples of its page type, drop constants, noise, secrets and
// long text; keep a click target seen several times. The review shows reasons, never sampled values.
import { LEARN, looksNoisy, looksSecret, sectionOf, type DroppedField, type Profile, type ProfileField, type Sample } from '@helenite/usage-schema';

const NAMES: Record<string, { name: string; source: string }> = {
  title: { name: 'Page title', source: 'Page title' },
  h1: { name: 'Headline', source: 'h1' },
  h2: { name: 'Subheading', source: 'h2' },
  author: { name: 'Byline', source: 'a[rel=author]' },
  'og:type': { name: 'Page kind', source: 'og:type' },
  'ld:type': { name: 'Structured type', source: 'JSON-LD @type' },
  'ld:headline': { name: 'Structured headline', source: 'JSON-LD headline' },
  section: { name: 'Article section', source: 'URL path' },
};
const CONSENT = /\b(accept|agree|consent|cookies?|dismiss|got it|close|reject|decline)\b/i;

const describe = (key: string) => NAMES[key] ?? { name: key.replace(/^[a-z]+:/, ''), source: key };

interface Candidate {
  /** Value per sample that has it, and the page type of each. */
  values: string[];
  types: string[];
}

function pageCandidates(pages: Extract<Sample, { k: 'page' }>[]): Map<string, Candidate> {
  const out = new Map<string, Candidate>();
  const add = (key: string, value: string, type: string) => {
    const c = out.get(key) ?? { values: [], types: [] };
    c.values.push(value);
    c.types.push(type);
    out.set(key, c);
  };
  for (const s of pages) {
    for (const [k, v] of Object.entries(s.f)) add(k, v, s.p);
    const sec = sectionOf(s.p);
    if (sec) add('section', sec, s.p);
  }
  return out;
}

/** Coverage of a field: its best share of the samples of one page type (types with fewer than 3 samples are ignored when others exist). */
function coverageOf(c: Candidate, perType: Map<string, number>): number {
  const have = new Map<string, number>();
  for (const t of c.types) have.set(t, (have.get(t) ?? 0) + 1);
  const big = [...perType.entries()].filter(([, n]) => n >= 3);
  const pool = big.length ? big : [...perType.entries()];
  return Math.max(0, ...pool.map(([t, n]) => (have.get(t) ?? 0) / n));
}

/** Why a field is not kept, or null when it is. */
export function dropReason(values: string[], coverage: number): string | null {
  if (coverage < LEARN.coverage) return 'rare';
  if (values.some(looksSecret)) return 'looks like a secret';
  const avg = values.reduce((n, v) => n + v.length, 0) / values.length;
  if (avg > LEARN.maxValue) return 'too long';
  if (values.filter(looksNoisy).length / values.length > 0.5) return 'changes on every load';
  if (new Set(values).size === 1 && values.length >= LEARN.constantMin) return 'constant on every page';
  return null;
}

export function scoreSamples(domain: string, samples: Sample[], now: number): Profile {
  const pages = samples.filter((s): s is Extract<Sample, { k: 'page' }> => s.k === 'page');
  const clicks = samples.filter((s): s is Extract<Sample, { k: 'click' }> => s.k === 'click');
  const perType = new Map<string, number>();
  for (const s of pages) perType.set(s.p, (perType.get(s.p) ?? 0) + 1);
  const fields: ProfileField[] = [];
  const dropped: DroppedField[] = [];

  for (const [key, c] of pageCandidates(pages)) {
    const coverage = coverageOf(c, perType);
    const { name, source } = describe(key);
    const reason = dropReason(c.values, coverage);
    if (reason) dropped.push({ key, name, reason });
    else fields.push({ key, name, source, kind: 'field', coverage: Math.round(coverage * 100) / 100, enabled: true });
  }

  const seen = new Map<string, number>();
  for (const s of clicks) seen.set(s.label, (seen.get(s.label) ?? 0) + 1);
  for (const [label, times] of seen) {
    const key = `click:${label}`;
    const name = `${label} button`;
    const reason = looksSecret(label) ? 'looks like a secret' : looksNoisy(label) ? 'changes on every load' : CONSENT.test(label) ? 'banner or consent control' : times < LEARN.clickMin ? 'rare' : null;
    if (reason) dropped.push({ key, name, reason });
    else fields.push({ key, name, source: `click “${label}”`, kind: 'click', coverage: 0, times, enabled: true });
  }
  fields.sort((a, b) => Number(a.kind === 'click') - Number(b.kind === 'click') || b.coverage - a.coverage || a.key.localeCompare(b.key));
  return { v: 1, domain, status: 'review', samples: samples.length, created: now, fields, dropped };
}
