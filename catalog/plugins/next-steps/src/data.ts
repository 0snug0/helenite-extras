// What the plugin keeps: when it was first turned on (less the first look), and what was ticked.
import { firstSince } from './steps';

export interface Data {
  since: number;
  ticked: string[];
}

export function readData(saved: unknown, now: number): Data {
  const d = (saved ?? {}) as { since?: unknown; ticked?: unknown };
  return {
    since: typeof d.since === 'number' && Number.isFinite(d.since) ? d.since : firstSince(now),
    ticked: Array.isArray(d.ticked) ? d.ticked.filter((k): k is string => typeof k === 'string') : [],
  };
}

export function setTick(data: Data, key: string, on: boolean): Data {
  const rest = data.ticked.filter((k) => k !== key);
  return { since: data.since, ticked: on ? [...rest, key] : rest };
}
