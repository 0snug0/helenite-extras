// Navigation state of the `github` view and the one helper every widget and command uses to open it.
import type { App, WorkspaceLeaf } from 'obsidian';

export const VIEW_GITHUB = 'github';

export type GithubScreen = 'pulls' | 'commits' | 'pull' | 'commit';

export interface GithubState {
  screen: GithubScreen;
  /** Pull request number, on the `pull` screen. */
  number?: number;
  /** Commit hash, on the `commit` screen. */
  sha?: string;
}

/** A state read from saved view state: anything unusable becomes the pull request list. */
export function parseState(raw: unknown): GithubState {
  const s = (raw !== null && typeof raw === 'object' ? raw : {}) as { screen?: unknown; number?: unknown; sha?: unknown };
  if (s.screen === 'pull' && typeof s.number === 'number' && Number.isInteger(s.number) && s.number > 0) {
    return { screen: 'pull', number: s.number };
  }
  if (s.screen === 'commit' && typeof s.sha === 'string' && s.sha.trim()) return { screen: 'commit', sha: s.sha.trim() };
  if (s.screen === 'commits') return { screen: 'commits' };
  return { screen: 'pulls' };
}

type Root = unknown;
interface Splits {
  leftSplit?: Root;
  rightSplit?: Root;
}

/** True when the leaf sits in a side panel. */
export function isInSidePanel(app: App, leaf: WorkspaceLeaf): boolean {
  return !isMain(app, leaf);
}

/** True when the leaf sits in the main area, not in a side panel. */
function isMain(app: App, leaf: WorkspaceLeaf): boolean {
  const { leftSplit, rightSplit } = app.workspace as unknown as Splits;
  const root = leaf.getRoot() as Root;
  return root !== leftSplit && root !== rightSplit;
}

/**
 * Shows a screen of the GitHub view: reuses a `github` leaf outside the side panels, or makes a tab.
 * Sets the view state so Back and Forward walk the screens.
 */
export async function openGithub(app: App, state: GithubState): Promise<WorkspaceLeaf> {
  const leaf = app.workspace.getLeavesOfType(VIEW_GITHUB).find((l) => isMain(app, l)) ?? app.workspace.getLeaf('tab');
  await leaf.setViewState({ type: VIEW_GITHUB, state: { ...parseState(state) }, active: true });
  app.workspace.revealLeaf(leaf);
  return leaf;
}

/** Shows the GitHub view in the right side panel, where it draws compact. Moves `from` there, or reuses a panel leaf. */
export async function openInSidebar(app: App, from?: WorkspaceLeaf): Promise<WorkspaceLeaf | null> {
  const state = parseState(from ? (from.view as unknown as { getState(): unknown }).getState() : { screen: 'pulls' });
  const leaf = app.workspace.getRightLeaf(false);
  if (!leaf) return null;
  await leaf.setViewState({ type: VIEW_GITHUB, state: { ...state }, active: true });
  app.workspace.revealLeaf(leaf);
  if (from) from.detach();
  return leaf;
}
