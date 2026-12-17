// Learning mode in the service worker: keeps samples in extension storage, hands them to the plugin as one transient file when
// sampling ends, reads the plugin's profiles, and queues `item` events for a site with an active profile.
import { LEARN, LEARNING_FOLDER, PROFILES_FOLDER, dayOf, enabledKeys, looksSecret, parseProfile, profileFileName, progressFileName, samplesFileName, serializeProgress, serializeSamples, type ItemEvent, type UsageConfig } from '@helenite/usage-schema';
import { addSample, isFull, progressOf, type Learning } from './learn-state';
import { namesIn, readIn, removeIn, writeIn, type DirHandle } from './writer';

export interface LearnStore {
  learn: Record<string, Learning>;
  /** Sites whose samples were handed over and not yet scored, so a restart waits for the plugin. */
  handed: Record<string, number>;
  /** Enabled field keys of each active profile. */
  profiles: Record<string, string[]>;
  items: ItemEvent[];
}
export const EMPTY_LEARN: LearnStore = { learn: {}, handed: {}, profiles: {}, items: [] };
export const LEARN_KEYS = Object.keys(EMPTY_LEARN);

export const getLearn = async (): Promise<LearnStore> => ({ ...EMPTY_LEARN, ...(await chrome.storage.local.get(LEARN_KEYS)) });
export const setLearn = (patch: Partial<LearnStore>) => chrome.storage.local.set(patch);

const matches = (domain: string) => [`*://*.${domain}/*`, `*://${domain}/*`];

/** Registers the learn content script for one site. Needs the site's permission, which the popup asked for. */
export async function registerSite(domain: string): Promise<void> {
  try {
    await chrome.scripting.registerContentScripts([{ id: `learn-${domain}`, matches: matches(domain), js: ['learn-content.js'], runAt: 'document_idle', persistAcrossSessions: true }]);
  } catch {
    // Already registered.
  }
}
export async function unregisterSite(domain: string): Promise<void> {
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [`learn-${domain}`] });
  } catch {
    // Not registered.
  }
}

/** What the content script on `domain` should do now. */
export function modeFor(store: LearnStore, config: UsageConfig, domain: string): { mode: 'learning' | 'recording' | 'off'; keys: string[] } {
  if (config.paused) return { mode: 'off', keys: [] };
  if (store.learn[domain]) return { mode: 'learning', keys: [] };
  const keys = store.profiles[domain];
  return keys?.length ? { mode: 'recording', keys } : { mode: 'off', keys: [] };
}

export async function onSample(domain: string, raw: unknown): Promise<void> {
  const s = await getLearn();
  const cur = s.learn[domain];
  if (!cur) return;
  await setLearn({ learn: { ...s.learn, [domain]: addSample(cur, raw) } });
}

/** Queues an item for a site with an active profile: only enabled keys, and nothing that looks like a secret. */
export async function onItem(domain: string, path: string, fields: Record<string, string>, now: number): Promise<void> {
  const s = await getLearn();
  const keys = s.profiles[domain] ?? [];
  const kept = Object.fromEntries(Object.entries(fields ?? {}).filter(([k, v]) => keys.includes(k) && typeof v === 'string' && v && !looksSecret(v)).map(([k, v]) => [k, v.slice(0, 120)]));
  if (!Object.keys(kept).length) return;
  const item: ItemEvent = { t: 'item', ts: now, day: dayOf(now), domain, path: String(path).slice(0, 200), fields: kept };
  await setLearn({ items: [...s.items, item].slice(-500) });
}

export async function startLearning(domain: string, now: number): Promise<void> {
  const s = await getLearn();
  const { [domain]: _gone, ...handed } = s.handed;
  await setLearn({ learn: { ...s.learn, [domain]: { samples: [], started: now } }, handed });
  await registerSite(domain);
}

/**
 * Called on every flush, with the vault folder open. Writes progress, hands finished or stopped samples over as one file,
 * drops discarded ones, starts a restarted site, and reads the plugin's profiles.
 */
export async function syncLearning(dir: DirHandle, config: UsageConfig, now: number): Promise<void> {
  const s = await getLearn();
  const learn = { ...s.learn };
  const handed = { ...s.handed };
  for (const [domain, state] of Object.entries(learn)) {
    if (!config.learnSites.includes(domain)) {
      delete learn[domain];
      await removeIn(dir, LEARNING_FOLDER, progressFileName(domain));
    } else if (isFull(state) || config.learnStop.includes(domain)) {
      await writeIn(dir, LEARNING_FOLDER, samplesFileName(domain), serializeSamples({ v: 1, domain, samples: state.samples }));
      delete learn[domain];
      handed[domain] = now;
    } else {
      await writeIn(dir, LEARNING_FOLDER, progressFileName(domain), serializeProgress(progressOf(domain, state, now)));
    }
  }
  const files = await namesIn(dir, PROFILES_FOLDER);
  const profiles: Record<string, string[]> = {};
  const known = new Set<string>();
  for (const name of files) {
    const p = parseProfile(await readIn(dir, PROFILES_FOLDER, name));
    if (!p || name !== profileFileName(p.domain)) continue;
    known.add(p.domain);
    delete handed[p.domain];
    if (p.status === 'active') profiles[p.domain] = enabledKeys(p);
  }
  for (const domain of Object.keys(handed)) if (!config.learnSites.includes(domain) && !known.has(domain)) delete handed[domain];
  // A site on the learn list with no state, no profile and nothing handed over starts (or restarts, after Relearn).
  for (const domain of config.learnSites) {
    if (learn[domain] || known.has(domain) || handed[domain]) continue;
    if (!(await chrome.permissions.contains({ origins: matches(domain) }))) continue;
    learn[domain] = { samples: [], started: now };
    await registerSite(domain);
  }
  for (const domain of s.learn && Object.keys(s.learn)) if (!learn[domain] && !profiles[domain]) await unregisterSite(domain);
  await setLearn({ learn, handed, profiles });
}
