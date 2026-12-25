// The settings, who started a session, and what the notification says. Pure.

export interface Settings {
  enabled: boolean;
  /** 0: any time. */
  minMinutes: number;
  /** Sessions agents and other sessions start, too. */
  agents: boolean;
}

export const DEFAULTS: Settings = { enabled: true, minMinutes: 1, agents: false };

export const DURATIONS: Record<string, string> = { '0': 'Any time', '1': '1 minute', '5': '5 minutes', '15': '15 minutes' };

export function readSettings(saved: unknown): Settings {
  const s = (saved ?? {}) as Partial<Record<keyof Settings, unknown>>;
  return {
    enabled: typeof s.enabled === 'boolean' ? s.enabled : DEFAULTS.enabled,
    minMinutes: typeof s.minMinutes === 'number' && String(s.minMinutes) in DURATIONS ? s.minMinutes : DEFAULTS.minMinutes,
    agents: typeof s.agents === 'boolean' ? s.agents : DEFAULTS.agents,
  };
}

/** What a session's note says about it. */
export interface Note { path: string; title?: string; origin?: string }

export type StartedBy = 'user' | 'agent' | 'ticket';

export function startedBy(origin: string | undefined): StartedBy {
  if (!origin) return 'user';
  if (origin.startsWith('agent:') || origin.startsWith('session:')) return 'agent';
  // Anything else (`phone`, `cloud`) is still the user.
  return /^[A-Za-z][A-Za-z0-9]*-\d+$/.test(origin) ? 'ticket' : 'user';
}

export function wanted(settings: Settings, note: Note | null, worked: number): boolean {
  const who = startedBy(note?.origin);
  return settings.enabled && worked >= settings.minMinutes * 60_000 && (who === 'user' || (who === 'agent' && settings.agents));
}

export function duration(ms: number): string {
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (ms < 60_000) return count(Math.max(1, Math.round(ms / 1000)), 'second');
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return count(minutes, 'minute');
  const rest = minutes % 60;
  return `${count(Math.floor(minutes / 60), 'hour')}${rest ? ` ${count(rest, 'minute')}` : ''}`;
}

export function message(note: Note | null, worked: number, vault: string): { title: string; body: string } {
  return { title: note?.title || 'Session', body: `Done after ${duration(worked)}, in ${vault}` };
}
