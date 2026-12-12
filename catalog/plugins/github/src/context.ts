import type { App } from 'obsidian';
import type { Settings } from './settings';
import type { GhContext } from './gh';

/** Where git runs (the repository folder, or this vault's folder), and which account and repository the pull requests come from. */
export function ghContext(app: App, s: Settings): GhContext {
  const adapter = app.vault.adapter as { getBasePath?: () => string };
  return { app, cwd: s.repoPath.trim() || adapter.getBasePath?.() || '.', account: s.accountLabel.trim(), repo: s.repo.trim() };
}

export function ago(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const mins = Math.round((Date.now() - t) / 60_000);
  if (mins < 60) return `${Math.max(mins, 0)} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  if (mins < 60 * 24 * 30) return `${Math.round(mins / 1440)} d ago`;
  return new Date(t).toLocaleDateString();
}

/** Tone of a PR state or check conclusion, for a status text. */
export function prTone(state: string): 'success' | 'danger' | 'accent' | 'default' {
  switch (state.toUpperCase()) {
    case 'OPEN': return 'success';
    case 'MERGED': return 'accent';
    case 'CLOSED': return 'danger';
    default: return 'default';
  }
}

export function checkTone(conclusion: string): 'success' | 'danger' | 'warning' | 'default' {
  const c = conclusion.toUpperCase();
  if (c === 'SUCCESS') return 'success';
  if (['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED'].includes(c)) return 'danger';
  if (['PENDING', 'QUEUED', 'IN_PROGRESS', 'NEUTRAL', 'SKIPPED', 'EXPECTED'].includes(c)) return 'warning';
  return 'default';
}
