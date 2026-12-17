// Learning mode: the sample, progress and profile files, the thresholds, and the secret check both the browser extension and
// the plugin's scorer apply. Samples hold page structure and short labels only, never values a user typed.

/** Thresholds, in one place. */
export const LEARN = {
  /** Samples to collect before the plugin scores them. */
  samples: 100,
  /** Fewest samples that may be reviewed when learning is stopped early. */
  minSamples: 20,
  /** A field must be present in this share of the samples of a page type. */
  coverage: 0.6,
  /** One distinct value in this many samples or more is a constant. */
  constantMin: 10,
  /** A click target must be seen this many times. */
  clickMin: 3,
  /** Longest kept value; a longer one is "too long". */
  maxValue: 80,
  /** Longest label or value stored in a sample. */
  maxLabel: 120,
} as const;

export const LEARNING_FOLDER = 'learning';
export const PROFILES_FOLDER = 'profiles';
export const samplesFileName = (domain: string): string => `${domain}.samples.json`;
export const progressFileName = (domain: string): string => `${domain}.progress.json`;
export const profileFileName = (domain: string): string => `${domain}.json`;

const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const JWT = /\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{0,}/;
const PREFIXED = /\b(?:sk|pk|ghp|gho|xox[bap]|AKIA|AIza|ya29)[-_.A-Za-z0-9]{8,}/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^[0-9a-f]{16,}$/i;
const LABELLED = /\b(?:password|passwd|secret|token|api[_-]?key|bearer|session(?:id)?)\b\s*[:=]/i;

/** True when a value looks like something private: an email, a token, a key, a card number, a long hex or base64 string. */
export function looksSecret(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (EMAIL.test(v) || JWT.test(v) || PREFIXED.test(v) || LABELLED.test(v) || UUID.test(v)) return true;
  const digits = v.replace(/[\s-]/g, '');
  if (/^\d{13,19}$/.test(digits) && /^[\d\s-]+$/.test(v)) return true;
  if (HEX.test(v)) return true;
  // A long run with no spaces that mixes letters and digits (base64, an opaque token).
  return !/\s/.test(v) && v.length >= 24 && /^[A-Za-z0-9+/=_-]+$/.test(v) && /\d/.test(v) && /[A-Za-z]/.test(v);
}

/** A value that changes on every load: an id, a long number, or mostly digits and symbols. */
export function looksNoisy(value: string): boolean {
  const v = value.trim();
  if (!v) return true;
  if (UUID.test(v) || HEX.test(v) || /^\d{5,}$/.test(v)) return true;
  if (!/\s/.test(v) && v.length >= 10 && /\d/.test(v) && /[A-Za-z]/.test(v) && !/[aeiou]{1}[a-z]{2,}\b/i.test(v.replace(/\d/g, ''))) return true;
  const plain = v.replace(/[A-Za-z\s]/g, '');
  return v.length >= 6 && plain.length / v.length > 0.4;
}

/** The first path segment of a URL pattern when the pattern is deeper than one level; the "section" of a site. */
export function sectionOf(pattern: string): string | null {
  const segs = pattern.split('?')[0].split('/').filter(Boolean);
  return segs.length > 1 && !segs[0].startsWith(':') ? segs[0] : null;
}

/** One page view or one click, structure only. `p` is the URL pattern (ids and numbers turned into :id, query keys only). */
export type Sample = { k: 'page'; p: string; f: Record<string, string> } | { k: 'click'; p: string; label: string; tag: string };

export interface SamplesFile {
  v: 1;
  domain: string;
  samples: Sample[];
}

/** Progress the extension writes so the plugin can show it. */
export interface LearnProgress {
  v: 1;
  domain: string;
  count: number;
  target: number;
  pageTypes: number;
  clickTargets: number;
  updated: number;
}

export interface ProfileField {
  /** `title`, `h1`, `section`, `click:Like`, ... */
  key: string;
  name: string;
  /** Where it comes from, for the review row. */
  source: string;
  kind: 'field' | 'click';
  /** Share of samples (0-1) for a field; times seen for a click. */
  coverage: number;
  times?: number;
  enabled: boolean;
}

export interface DroppedField {
  key: string;
  name: string;
  reason: string;
}

export interface Profile {
  v: 1;
  domain: string;
  status: 'review' | 'active';
  samples: number;
  created: number;
  fields: ProfileField[];
  dropped: DroppedField[];
}

const str = (v: unknown, max: number = LEARN.maxLabel): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Reads a sample, or null when it is out of shape or any value looks like a secret. */
export function parseSample(o: any): Sample | null {
  if (!o || typeof o !== 'object') return null;
  const p = str(o.p, 200);
  if (!p) return null;
  if (o.k === 'click') {
    const label = str(o.label, 40);
    const tag = str(o.tag, 20);
    return label && tag && !looksSecret(label) ? { k: 'click', p, label, tag } : null;
  }
  if (o.k !== 'page' || !o.f || typeof o.f !== 'object') return null;
  const f: Record<string, string> = {};
  for (const [key, val] of Object.entries(o.f)) {
    const s = str(val);
    if (!s || !/^[\w:.-]{1,24}$/.test(key)) continue;
    if (looksSecret(s)) return null;
    f[key] = s;
  }
  return { k: 'page', p, f };
}

export function parseSamples(raw: string | null | undefined): SamplesFile | null {
  try {
    const o = JSON.parse(raw ?? '');
    if (!o || typeof o.domain !== 'string' || !Array.isArray(o.samples)) return null;
    const samples = o.samples.map(parseSample).filter((s: Sample | null): s is Sample => !!s);
    return { v: 1, domain: o.domain, samples };
  } catch {
    return null;
  }
}
export const serializeSamples = (s: SamplesFile): string => JSON.stringify(s);

export function parseProgress(raw: string | null | undefined): LearnProgress | null {
  try {
    const o = JSON.parse(raw ?? '');
    if (!o || typeof o.domain !== 'string') return null;
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
    return { v: 1, domain: o.domain, count: n(o.count), target: n(o.target) || LEARN.samples, pageTypes: n(o.pageTypes), clickTargets: n(o.clickTargets), updated: n(o.updated) };
  } catch {
    return null;
  }
}
export const serializeProgress = (p: LearnProgress): string => JSON.stringify(p);

export function parseProfile(raw: string | null | undefined): Profile | null {
  try {
    const o = JSON.parse(raw ?? '');
    if (!o || typeof o.domain !== 'string' || !Array.isArray(o.fields)) return null;
    const fields: ProfileField[] = [];
    for (const f of o.fields) {
      const key = str(f?.key, 60);
      if (!key) continue;
      fields.push({ key, name: str(f.name, 60) ?? key, source: str(f.source, 80) ?? '', kind: f.kind === 'click' ? 'click' : 'field', coverage: typeof f.coverage === 'number' ? f.coverage : 0, times: typeof f.times === 'number' ? f.times : undefined, enabled: f.enabled === true });
    }
    const dropped: DroppedField[] = (Array.isArray(o.dropped) ? o.dropped : []).flatMap((d: any) => (str(d?.key, 60) ? [{ key: str(d.key, 60)!, name: str(d.name, 60) ?? d.key, reason: str(d.reason, 80) ?? '' }] : []));
    return { v: 1, domain: o.domain, status: o.status === 'active' ? 'active' : 'review', samples: typeof o.samples === 'number' ? o.samples : 0, created: typeof o.created === 'number' ? o.created : 0, fields, dropped };
  } catch {
    return null;
  }
}
export const serializeProfile = (p: Profile): string => JSON.stringify(p, null, 2);

/** The keys an active profile records. */
export const enabledKeys = (p: Profile | null | undefined): string[] => (p && p.status === 'active' ? p.fields.filter((f) => f.enabled).map((f) => f.key) : []);
