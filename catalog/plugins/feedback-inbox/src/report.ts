// One feedback report: a markdown file with frontmatter, as Helenite's feedback_submit writes it. Pure, no file access.
export type State = 'new' | 'ticketed' | 'dismissed';

export interface Report {
  /** The file name without `.md`: what history and writes name it by. */
  id: string;
  path: string;
  kind: 'bug' | 'feature' | 'unknown';
  title: string;
  severity: '' | 'low' | 'medium' | 'high';
  state: State;
  /** Milliseconds since the epoch; 0 when neither the frontmatter nor the file name says. */
  created: number;
  vault: string;
  session: string;
  ticket: string;
  /** False once moved back to New: tickets that name it no longer move it. */
  matching: boolean;
  body: string;
  /** Why the file cannot be marked, or '' when it can. */
  problem: string;
}

const FENCE = /^---[ \t]*\r?$/;

/** The frontmatter's line range (the two `---` lines), `null` with none, `'open'` when it is never closed. */
function frontmatter(lines: string[]): { end: number } | null | 'open' {
  if (!FENCE.test(lines[0] ?? '')) return null;
  const end = lines.findIndex((l, i) => i > 0 && FENCE.test(l));
  return end < 0 ? 'open' : { end };
}

function unquote(v: string): string {
  if (v.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(v);
      if (typeof parsed === 'string') return parsed;
    } catch { /* not JSON: kept as typed */ }
  }
  return v.replace(/^(['"])(.*)\1$/, '$2');
}

function stampOf(id: string): number {
  const m = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)/.exec(id);
  return m ? Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!) : 0;
}

export function parseReport(id: string, path: string, text: string): Report {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split('\n');
  const fm = frontmatter(lines);
  const fields: Record<string, string> = {};
  let body = clean;
  if (fm && fm !== 'open') {
    for (const line of lines.slice(1, fm.end)) {
      const m = /^([\w-]+):[ \t]*(.*?)[ \t\r]*$/.exec(line);
      if (m) fields[m[1]!] = unquote(m[2]!);
    }
    body = lines.slice(fm.end + 1).join('\n');
  }
  body = body.trim();
  const heading = /^#[ \t]+(.+?)[ \t\r]*$/m.exec(body)?.[1];
  const status = (fields.status ?? '').toLowerCase();
  const severity = (fields.severity ?? '').toLowerCase();
  return {
    id,
    path,
    kind: fields.kind === 'bug' || fields.kind === 'feature' ? fields.kind : 'unknown',
    title: fields.title || heading || id,
    severity: severity === 'low' || severity === 'medium' || severity === 'high' ? severity : '',
    state: status === '' || status === 'new' ? 'new' : status === 'ticketed' ? 'ticketed' : 'dismissed',
    created: Date.parse(fields.created ?? '') || stampOf(id),
    vault: fields.vault ?? '',
    session: fields.session && fields.session !== 'unknown' ? fields.session : '',
    ticket: fields.ticket ?? '',
    matching: fields.matching !== 'off',
    body,
    problem: fm === 'open' ? 'Its frontmatter is never closed, so it cannot be marked. Fix the file first.' : '',
  };
}

/**
 * The file's text with these frontmatter fields set, every other line as it was. A file with no frontmatter gets one.
 * Throws when the frontmatter is never closed: writing into it could damage the report.
 */
export function withFields(text: string, set: Record<string, string>): string {
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const lines = text.slice(bom.length).split('\n');
  const fm = frontmatter(lines);
  if (fm === 'open') throw new Error('The report has frontmatter that is never closed.');
  const eol = lines[0]?.endsWith('\r') ? '\r' : '';
  if (!fm) return `${bom}---\n${Object.entries(set).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n${lines.join('\n')}`;
  let end = fm.end;
  for (const [key, value] of Object.entries(set)) {
    const at = lines.findIndex((l, i) => i > 0 && i < end && l.startsWith(`${key}:`));
    if (at >= 0) lines[at] = `${key}: ${value}${eol}`;
    else lines.splice(end++, 0, `${key}: ${value}${eol}`);
  }
  return bom + lines.join('\n');
}

export function age(created: number, now: number): string {
  if (!created) return '';
  const days = Math.floor(Math.max(0, now - created) / 86_400_000);
  if (days < 1) return 'today';
  if (days < 7) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}

/** A project id (`recipes-1a2b3c`) as a name, when the registry does not know it. */
export const vaultName = (id: string, names: ReadonlyMap<string, string>): string => names.get(id) ?? id.replace(/-[0-9a-f]{6}$/, '');

export function details(r: Report, names: ReadonlyMap<string, string>, ticket = r.ticket): string {
  const kind = r.kind === 'bug' ? 'Bug' : r.kind === 'feature' ? 'Request' : 'Report';
  return [kind, r.severity, r.vault && vaultName(r.vault, names), ticket].filter(Boolean).join(' · ');
}
