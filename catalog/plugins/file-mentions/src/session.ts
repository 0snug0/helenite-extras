// The folder of the vault that the session behind a message box works in.
import type { App, View } from 'obsidian';

/** What the app's own views hold: a chat's state names its folder, and the New session box the one chosen or used last. */
interface SessionView {
  folder?: unknown;
  plugin?: { folders?: { last?(): unknown } };
}

const VAULT_FOLDER = '.';

export function folderOf(view: View | undefined): string {
  if (!view) return '';
  const box = view as unknown as SessionView;
  const folder = view.getState().folder ?? (view.getViewType() === 'helenite-new-session' ? (box.folder ?? box.plugin?.folders?.last?.()) : undefined);
  return typeof folder === 'string' && folder !== VAULT_FOLDER ? folder : '';
}

/** The view a message box is in, undefined for one in a dialog. */
export function viewOf(app: App, box: HTMLElement): View | undefined {
  let view: View | undefined;
  app.workspace.iterateAllLeaves((leaf) => {
    if (leaf.view?.containerEl.contains(box)) view = leaf.view;
  });
  return view;
}

/** The folder, from the vault's; empty for the vault's own, and for a box that is no session's. */
export const sessionFolder = (app: App, box: HTMLElement): string => folderOf(viewOf(app, box));
