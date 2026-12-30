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
}

export type DeployState = { screen: 'online' | 'providers' | 'new' } | { screen: 'agents'; provider: string } | { screen: 'secrets'; id: string } | { screen: 'check'; draft: Draft };

const texts = (raw: unknown): Record<string, string> => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter((e): e is [string, string] => typeof e[1] === 'string'));

/** Saved state; anything unusable becomes the list. */
export function parseState(raw: unknown): DeployState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as { screen?: unknown; provider?: unknown; id?: unknown; draft?: any };
  const d = s.draft;
  if (s.screen === 'check' && d && [d.folder, d.provider].every((v) => typeof v === 'string' && v) && typeof d.project === 'string' && Array.isArray(d.others)) {
    return { screen: 'check', draft: { folder: d.folder, provider: d.provider, project: d.project, newProject: d.newProject === true, ...(typeof d.account === 'string' ? { account: d.account } : {}), ...(d.anyone === true ? { anyone: true } : {}), extra: texts(d.extra), others: d.others.filter((x: unknown) => typeof x === 'string') } };
  }
  if (s.screen === 'agents' && typeof s.provider === 'string') return { screen: 'agents', provider: s.provider };
  if (s.screen === 'secrets' && typeof s.id === 'string') return { screen: 'secrets', id: s.id };
  return { screen: s.screen === 'providers' || s.screen === 'new' ? s.screen : 'online' };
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
