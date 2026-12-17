// What the view knows about each learned site: phase, progress and profile. Loading it also scores any finished samples file.
import { LEARN, type LearnProgress, type Profile, type UsageConfig } from '@helenite/usage-schema';
import type { UsageStore } from '../store';
import { ProfileStore, type LearnPhase } from './profile';

export interface LearnInfo {
  phase: LearnPhase;
  profile: Profile | null;
  progress: LearnProgress | null;
}

export interface LearnLoad {
  config: UsageConfig;
  info: Map<string, LearnInfo>;
}

/**
 * Scores samples the extension handed over (a profile in review, or nothing when there were too few), takes those sites off
 * the config's learn lists, and returns the phase of every site that is being learned or has a profile.
 */
export async function loadLearn(store: UsageStore, profiles: ProfileStore, config: UsageConfig): Promise<LearnLoad> {
  let cfg = config;
  for (const domain of config.learnSites) {
    if ((await profiles.scorePending(domain)) === 'none') continue;
    cfg = { ...cfg, learnSites: cfg.learnSites.filter((d) => d !== domain), learnStop: cfg.learnStop.filter((d) => d !== domain) };
  }
  if (cfg !== config) cfg = await store.saveConfig(cfg);
  const info = new Map<string, LearnInfo>();
  for (const p of await profiles.all()) info.set(p.domain, { phase: p.status, profile: p, progress: null });
  for (const domain of cfg.learnSites) if (!info.has(domain)) info.set(domain, { phase: 'learning', profile: null, progress: await profiles.progress(domain) });
  return { config: cfg, info };
}

export const percent = (n: number, target: number = LEARN.samples): number => Math.min(100, Math.round((n / target) * 100));
