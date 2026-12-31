// The lines under an app's row, in the words `ui.meter` draws: its use of today, then one for each job it reports. The view
// and the apps that ask for them get the same ones.
import type { MeterOptions } from 'helenite';
import type { BadJob, Job } from './jobs';
import type { AccountUse, LimitUse } from './usage';

/** A meter as plain data. */
export type Line = Pick<MeterOptions, 'label' | 'value' | 'sub' | 'tone' | 'title'> & { layout: 'inline' | 'stacked'; text: string };

const HOUR = 3_600_000;
const NEAR = 80;

export const num = (n: number): string => n.toLocaleString('en', { maximumFractionDigits: 2 });

/** "09:14", with the day in front unless it is within the last or next hours. */
export function clock(at: number, now: number): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === new Date(now).toDateString() || (at > now && at - now <= 24 * HOUR)) return time;
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, ${time}`;
}

/** How full a limit is, 0 to 100. Only a limit that is used up is 100. */
export const share = (l: LimitUse): number => (l.used >= l.free ? 100 : Math.floor((l.used / l.free) * 100));
export const toneOf = (l: LimitUse): 'default' | 'warning' | 'danger' => (l.used >= l.free ? 'danger' : share(l) >= NEAR ? 'warning' : 'default');

/** The limit that is closest to full. */
export function useLine(use: AccountUse & { mine: Record<string, number> }, app: string, now: number, compact = false): Line {
  const line = (label: string, text: string, more: Partial<Line> = {}): Line => ({ layout: 'inline', label, text, ...more });
  if (use.at === undefined || !use.limits.length) return line('Use today', use.error && !use.reading ? 'could not be read' : 'reading…');
  const l = use.limits.reduce((a, b) => (b.used / b.free > a.used / a.free ? b : a));
  const label = compact && use.plan === 'free' ? l.label : `${l.label} today`;
  const old = use.error ? [`read at ${clock(use.at, now)}`] : [];
  const by = compact ? [] : [`${num(l.by.length ? use.mine[l.id]! : 0)} by ${app}`];
  if (use.plan === 'paid') return line(label, [num(l.used), ...by, ...old].join(' · '));
  const resets = clock(use.resets, now);
  const parts = l.used >= l.free ? [`used up until ${resets}`, ...by] : [compact ? `${share(l)}%` : `${num(l.used)} of ${num(l.free)} free`, ...by, `resets ${resets}`];
  return line(label, [...parts, ...old].join(' · '), { value: share(l), tone: toneOf(l) });
}

export function jobLine(job: Job | BadJob, file: string, now: number): Line {
  if ('bad' in job) return { layout: 'stacked', label: job.id, text: 'cannot be read', tone: 'warning', sub: `${file} is damaged, or has no name or state.` };
  const { done, total, unit, state, text } = job;
  const amount = done === undefined ? '' : `${num(done)}${total ? ` of ${num(total)}` : ''}${unit ? ` ${unit}` : ''}`;
  const quietSince = now - Math.max(job.at, state === 'paused' ? (job.until ?? Infinity) : 0) > HOUR;
  const quiet = (state === 'running' || state === 'paused') && quietSince;
  const heard = clock(job.at, now);
  const said: Record<Job['state'], string> = {
    running: quiet ? `No news since ${heard}. It may have stopped.` : '',
    paused: quiet ? `It should have gone on at ${clock(job.until!, now)}. No news since ${heard}.` : job.until ? `Paused until ${clock(job.until, now)}.` : 'Paused.',
    failed: 'Failed.',
    done: `Done at ${heard}.`,
  };
  const tone = quiet ? 'warning' : ({ running: 'accent', paused: 'default', failed: 'danger', done: 'success' } as const)[state];
  const sub = [said[state], ...(quiet && state === 'running' ? [] : [text ?? ''])].filter(Boolean).join(' ');
  return {
    layout: 'stacked', label: job.name, text: amount, tone,
    ...(state === 'done' ? { value: 100 } : total && done !== undefined ? { value: Math.min(100, Math.floor((done / total) * 100)) } : {}),
    ...(sub ? { sub } : {}),
  };
}
