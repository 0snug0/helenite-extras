// Settings: the defaults, their merge with saved data, and which notes count as meetings. No obsidian import, so tested alone.
import { SUMMARY } from './summary';

export type Generator = 'model-free' | 'command';

export interface Settings {
  /** Where meeting notes live, as a glob over vault paths. Empty: the whole vault. */
  folder: string;
  /** A note is a meeting when this property has this value. An empty value turns the filter off. */
  typeKey: string;
  typeValue: string;
  eventIdKey: string;
  dateKey: string;
  startKey: string;
  attendeesKey: string;
  aliasKey: string;
  /** Start times this many minutes apart, on the same date, are the same meeting. */
  timeWindow: number;
  /** Titles at least this similar (0 to 1), on the same date, are the same meeting. */
  titleThreshold: number;
  /** Marker names (`<!-- BEGIN X -->`) whose blocks are summaries to combine. */
  sources: string[];
  generator: Generator;
  command: string;
  /** Re-summarize a meeting note shortly after its source blocks change. */
  autoOnModify: boolean;
  /** Collapse the source sections in reading view; a click on a source heading shows them. */
  foldSources: boolean;
}

export const DEFAULTS: Settings = {
  folder: 'Meetings/**',
  typeKey: 'Type',
  typeValue: 'Meeting',
  eventIdKey: 'Event-id',
  dateKey: 'Date',
  startKey: 'Start',
  attendeesKey: 'Attendees',
  aliasKey: 'Alias',
  timeWindow: 20,
  titleThreshold: 0.8,
  sources: ['ZOOM NOTES', 'LOCAL SUMMARY'],
  generator: 'model-free',
  command: 'claude -p',
  autoOnModify: true,
  foldSources: true,
};

/** Saved data over the defaults; values of the wrong type fall back to the default. */
export function mergeSettings(saved: unknown): Settings {
  const out: Settings = { ...DEFAULTS, sources: [...DEFAULTS.sources] };
  if (!saved || typeof saved !== 'object') return out;
  const s = saved as Record<string, unknown>;
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    const v = s[key];
    const d = DEFAULTS[key];
    if (Array.isArray(d)) {
      if (Array.isArray(v)) (out as any)[key] = cleanNames(v.filter((x): x is string => typeof x === 'string'));
    } else if (typeof v === typeof d) (out as any)[key] = v;
  }
  if (out.generator !== 'model-free' && out.generator !== 'command') out.generator = DEFAULTS.generator;
  return out;
}

/** Source names trimmed, upper case and once each, without the combined summary's own name (it cannot be a source). */
const cleanNames = (names: string[]): string[] => [...new Set(names.map((s) => s.trim().toUpperCase()).filter((s) => s && s !== SUMMARY))];

/** "ZOOM NOTES, local summary" -> ["ZOOM NOTES", "LOCAL SUMMARY"]. */
export function parseList(text: string): string[] {
  return cleanNames(text.split(','));
}

/** `**` any depth, `*` within one folder, `?` one character. A glob without wildcards matches that folder and below. */
export function globToRegExp(glob: string): RegExp {
  const g = glob.trim().replace(/^\/+/, '');
  if (!g) return /^/;
  if (!/[*?]/.test(g)) return new RegExp(`^${escapeRe(g.replace(/\/+$/, ''))}(/|$)`);
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') {
      re += '.*';
      i++;
      if (g[i + 1] === '/') i++;
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += escapeRe(c);
  }
  return new RegExp(`^${re}$`);
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether a note at `path` with this frontmatter is a meeting under these settings. */
export function isMeeting(path: string, frontmatter: Record<string, unknown> | undefined, s: Settings): boolean {
  if (!path.endsWith('.md') || !globToRegExp(s.folder).test(path)) return false;
  if (!s.typeValue.trim()) return true;
  const v = frontmatter?.[s.typeKey];
  const values = Array.isArray(v) ? v : [v];
  return values.some((x) => String(x ?? '').trim().toLowerCase() === s.typeValue.trim().toLowerCase());
}
