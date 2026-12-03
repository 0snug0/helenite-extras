// The plugin's saved data (data.json) and its defaults. Plain TypeScript: test/settings.test.ts runs it under Node.
import type { PrState } from './parse';

export interface Settings {
  /** The git repository's folder. Empty means this vault's folder. */
  repoPath: string;
  /** The GitHub CLI command (`gh`, or a full path). It must be signed in with `gh auth login`. */
  ghPath: string;
  prState: PrState;
  prLimit: number;
  commitLimit: number;
  showStatusBar: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  repoPath: '',
  ghPath: 'gh',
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
    ghPath: typeof s.ghPath === 'string' && s.ghPath.trim() ? s.ghPath : DEFAULT_SETTINGS.ghPath,
    prState: PR_STATES.includes(s.prState as PrState) ? (s.prState as PrState) : DEFAULT_SETTINGS.prState,
    prLimit: clamp(s.prLimit, DEFAULT_SETTINGS.prLimit),
    commitLimit: clamp(s.commitLimit, DEFAULT_SETTINGS.commitLimit),
    showStatusBar: typeof s.showStatusBar === 'boolean' ? s.showStatusBar : DEFAULT_SETTINGS.showStatusBar,
  };
}
