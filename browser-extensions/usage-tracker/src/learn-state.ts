// Pure logic for samples kept in the extension while a site is being learned.
import { LEARN, parseSample, type LearnProgress, type Sample } from '@helenite/usage-schema';

export interface Learning {
  samples: Sample[];
  started: number;
}

/** Adds a sample (re-checked for secrets). Stops adding at the target. */
export function addSample(state: Learning, raw: unknown): Learning {
  const s = parseSample(raw);
  if (!s || state.samples.length >= LEARN.samples) return state;
  return { ...state, samples: [...state.samples, s] };
}

export const isFull = (state: Learning): boolean => state.samples.length >= LEARN.samples;

export function progressOf(domain: string, state: Learning, now: number): LearnProgress {
  const pages = new Set<string>();
  const clicks = new Set<string>();
  for (const s of state.samples) (s.k === 'page' ? pages.add(s.p) : clicks.add(s.label));
  return { v: 1, domain, count: state.samples.length, target: LEARN.samples, pageTypes: pages.size, clickTargets: clicks.size, updated: now };
}
