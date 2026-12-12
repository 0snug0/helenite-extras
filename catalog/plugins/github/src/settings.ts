// The plugin's saved data (data.json) and its defaults. Plain TypeScript: test/settings.test.ts runs it under Node.
import type { PrState } from './parse';

export interface Settings {
  /** The git repository's folder. Empty means this vault's folder. */
  repoPath: string;
  /** The GitHub account to use, as labelled in Settings, Accounts. Empty uses the only one this vault may use. */
  accountLabel: string;
  /** `owner/repo` of the pull requests. Empty reads it from the repository's origin remote. */
  repo: string;
  prState: PrState;
  prLimit: number;
  commitLimit: number;
  showStatusBar: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  repoPath: '',
  accountLabel: '',
  repo: '',
  prState: 'open',
  prLimit: 30,
  commitLimit: 30,
  showStatusBar: true,
};

const PR_STATES: PrState[] = ['open', 'closed', 'merged', 'all'];

function clamp(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(1, Math.round(n))) : fallback;
}

/** What `loadData()` returned (null on the first run), with every missing or bad setting filled in from the defaults. */
export function withDefaults(saved: unknown): Settings {
  const s = (saved !== null && typeof saved === 'object' ? saved : {}) as Partial<Settings>;
  return {
    repoPath: typeof s.repoPath === 'string' ? s.repoPath : DEFAULT_SETTINGS.repoPath,
    accountLabel: typeof s.accountLabel === 'string' ? s.accountLabel.trim() : DEFAULT_SETTINGS.accountLabel,
    repo: typeof s.repo === 'string' ? s.repo.trim() : DEFAULT_SETTINGS.repo,
    prState: PR_STATES.includes(s.prState as PrState) ? (s.prState as PrState) : DEFAULT_SETTINGS.prState,
    prLimit: clamp(s.prLimit, DEFAULT_SETTINGS.prLimit),
    commitLimit: clamp(s.commitLimit, DEFAULT_SETTINGS.commitLimit),
    showStatusBar: typeof s.showStatusBar === 'boolean' ? s.showStatusBar : DEFAULT_SETTINGS.showStatusBar,
  };
}

/** The settings a vault may override in `<configDir>/github.json`. */
export type VaultOverride = Partial<Pick<Settings, 'repoPath' | 'prState' | 'prLimit' | 'commitLimit'>>;

export const OVERRIDE_KEYS: (keyof VaultOverride)[] = ['repoPath', 'prState', 'prLimit', 'commitLimit'];

/** The vault file's path inside the vault. */
export function overridePath(configDir: string): string {
  return `${configDir}/github.json`;
}

/** What the vault file held, keeping only valid values of the overridable settings. */
export function parseOverride(raw: unknown): VaultOverride {
  const o = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: VaultOverride = {};
  if (typeof o.repoPath === 'string') out.repoPath = o.repoPath;
  if (PR_STATES.includes(o.prState as PrState)) out.prState = o.prState as PrState;
  if (o.prLimit !== undefined && Number.isFinite(Number(o.prLimit))) out.prLimit = clamp(o.prLimit, DEFAULT_SETTINGS.prLimit);
  if (o.commitLimit !== undefined && Number.isFinite(Number(o.commitLimit))) out.commitLimit = clamp(o.commitLimit, DEFAULT_SETTINGS.commitLimit);
  return out;
}

/** The global settings (`data.json`) with this vault's overrides on top: the vault wins. */
export function mergeSettings(saved: unknown, vaultFile: unknown): Settings {
  return { ...withDefaults(saved), ...parseOverride(vaultFile) };
}

/** What to write to `data.json`: the edited settings, but a value the vault overrides keeps its global value. */
export function globalToSave(edited: Settings, global: Settings, vaultFile: unknown): Settings {
  const o = parseOverride(vaultFile);
  const out: Settings = { ...edited };
  for (const k of OVERRIDE_KEYS) if (k in o) (out as unknown as Record<string, unknown>)[k] = global[k];
  return out;
}

/** The vault file's content with `key` set to `value` (or removed when `value` is undefined). Other keys are kept. */
export function withOverride(vaultFile: unknown, key: keyof VaultOverride, value: VaultOverride[keyof VaultOverride] | undefined): Record<string, unknown> {
  const base = (vaultFile !== null && typeof vaultFile === 'object' && !Array.isArray(vaultFile) ? { ...(vaultFile as Record<string, unknown>) } : {}) as Record<string, unknown>;
  if (value === undefined) delete base[key];
  else base[key] = value;
  return base;
}

/** Whether this vault's file overrides `key`. */
export function isOverridden(vaultFile: unknown, key: keyof VaultOverride): boolean {
  return key in parseOverride(vaultFile);
}
