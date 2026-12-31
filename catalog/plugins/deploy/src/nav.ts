// The screens of the view. Each is the view's state, so Back and Forward walk them.
import type { App, WorkspaceLeaf } from 'obsidian';

export const VIEW_DEPLOY = 'deploy';

/** What the form asks. */
export interface Draft {
  folder: string;
  provider: string;
  project: string;
  /** The account picked, where the provider asks for one. */
  account?: string;
  /** `project` is to be made. */
  newProject: boolean;
  /** What the provider's own fields hold, by id. */
  extra: Record<string, string>;
  /** People besides the account itself, in lower case. */
  others: string[];
  /** A server anyone can open. Otherwise only the account and `others`. */
  anyone?: boolean;
  /** Everyone in Sign-in, or no one. Otherwise `others`. */
  who?: 'list' | 'none';
}

/** Which database to move where. An agent fills in the first two. */
export interface DbDraft {
  app: string;
  to: 'cloudflare' | 'supabase' | 'here' | 'shared';
  /** The account or project at the host. */
  place: string;
}
const TO = ['cloudflare', 'supabase', 'here', 'shared'];

export type DbState = { screen: 'databases' } | { screen: 'move'; move?: DbDraft } | { screen: 'move-check'; move: DbDraft } | { screen: 'moving' | 'db-people'; app: string };
export type DeployState = DbState | { screen: 'online' | 'providers' | 'sign-in' } | { screen: 'new'; /** The app or site to pick. */ folder?: string } | { screen: 'agents'; provider: string } | { screen: 'secrets'; id: string } | { screen: 'usage'; /** The provider's account. */ account: string } | { screen: 'domain'; id: string; /** The address to check. */ host?: string } | { screen: 'check'; draft: Draft };

const texts = (raw: unknown): Record<string, string> => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter((e): e is [string, string] => typeof e[1] === 'string'));

function databaseState(s: { screen?: unknown; app?: unknown; move?: any } | null): DbState | null {
  const m = s?.move;
  const move: DbDraft | null = m && typeof m.app === 'string' && m.app && TO.includes(m.to) ? { app: m.app, to: m.to, place: typeof m.place === 'string' ? m.place : '' } : null;
  if (s?.screen === 'databases') return { screen: 'databases' };
  if (s?.screen === 'move') return { screen: 'move', ...(move ? { move } : {}) };
  if (s?.screen === 'move-check') return move ? { screen: 'move-check', move } : { screen: 'move' };
  if ((s?.screen === 'moving' || s?.screen === 'db-people') && typeof s.app === 'string') return { screen: s.screen, app: s.app };
  return null;
}

/** Saved state; anything unusable becomes the list. */
export function parseState(raw: unknown): DeployState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as { screen?: unknown; provider?: unknown; id?: unknown; account?: unknown; host?: unknown; folder?: unknown; draft?: any };
  const d = s.draft;
  const db = databaseState(raw as any);
  if (db) return db;
  if (s.screen === 'check' && d && [d.folder, d.provider].every((v) => typeof v === 'string' && v) && typeof d.project === 'string' && Array.isArray(d.others)) {
    return { screen: 'check', draft: { folder: d.folder, provider: d.provider, project: d.project, newProject: d.newProject === true, ...(typeof d.account === 'string' ? { account: d.account } : {}), ...(d.anyone === true ? { anyone: true } : {}), ...(d.who === 'list' || d.who === 'none' ? { who: d.who } : {}), extra: texts(d.extra), others: d.others.filter((x: unknown) => typeof x === 'string') } };
  }
  if (s.screen === 'agents' && typeof s.provider === 'string') return { screen: 'agents', provider: s.provider };
  if (s.screen === 'secrets' && typeof s.id === 'string') return { screen: 'secrets', id: s.id };
  if (s.screen === 'usage' && typeof s.account === 'string') return { screen: 'usage', account: s.account };
  if (s.screen === 'domain' && typeof s.id === 'string') return { screen: 'domain', id: s.id, ...(typeof s.host === 'string' && s.host ? { host: s.host } : {}) };
  if (s.screen === 'new') return { screen: 'new', ...(typeof s.folder === 'string' ? { folder: s.folder } : {}) };
  return { screen: s.screen === 'providers' || s.screen === 'sign-in' ? s.screen : 'online' };
}

export async function openDeploy(app: App, state: DeployState, right = false): Promise<void> {
  const { workspace } = app;
  const side = (l: WorkspaceLeaf) => l.getRoot() === workspace.rightSplit;
  const leaf = workspace.getLeavesOfType(VIEW_DEPLOY).find((l) => side(l) === right) ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf('tab'));
  if (!leaf) return;
  await leaf.setViewState({ type: VIEW_DEPLOY, active: true, state: { ...state } });
  await workspace.revealLeaf(leaf);
}

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** Emails typed in one box. Throws with the first that is none. */
export function parseEmails(text: string): string[] {
  const all = text.split(/[\s,;]+/).filter(Boolean).map((e) => e.toLowerCase());
  const bad = all.find((e) => !EMAIL.test(e));
  if (bad) throw new Error(`"${bad}" is not an email address.`);
  return [...new Set(all)];
}
