// What the plugin keeps: when it was first turned on (less the first look), what was ticked, and what was unticked.
import { firstSince } from './steps';

export interface Data {
  since: number;
  ticked: string[];
  /** Unticked by hand: a step here never ticks itself again. */
  unticked: string[];
}

const keys = (v: unknown): string[] => (Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : []);

export function readData(saved: unknown, now: number): Data {
  const d = (saved ?? {}) as { since?: unknown; ticked?: unknown; unticked?: unknown };
  return {
    since: typeof d.since === 'number' && Number.isFinite(d.since) ? d.since : firstSince(now),
    ticked: keys(d.ticked),
    unticked: keys(d.unticked),
  };
}

export function setTick(data: Data, key: string, on: boolean): Data {
  const ticked = data.ticked.filter((k) => k !== key);
  const unticked = data.unticked.filter((k) => k !== key);
  return { since: data.since, ticked: on ? [...ticked, key] : ticked, unticked: on ? unticked : [...unticked, key] };
}
