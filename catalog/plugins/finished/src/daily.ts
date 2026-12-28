// Puts a day's list in that day's daily note, made by the Daily notes plugin so your folder, format and template apply.
import { moment, type App, type TFile } from 'obsidian';
import { addFinished, type NoteGroup } from './note';

interface DailyNotes {
  createDailyNote(date: unknown): Promise<TFile>;
}

/** Null when Daily notes is off. */
export function dailyNotes(app: App): DailyNotes | null {
  const d = (app as any).internalPlugins?.getEnabledPluginById?.('daily-notes') as Partial<DailyNotes> | null | undefined;
  return typeof d?.createDailyNote === 'function' ? (d as DailyNotes) : null;
}

/** Returns how many tickets the note did not name yet, and its path. */
export async function addToDaily(app: App, daily: DailyNotes, day: string, groups: readonly NoteGroup[]): Promise<{ added: number; path: string }> {
  const note = await daily.createDailyNote((moment as any)(day, 'YYYY-MM-DD'));
  // An open editor saves what is typed a moment later; save it first, or our write would replace it.
  for (const leaf of app.workspace.getLeavesOfType('markdown')) {
    const view = leaf.view as unknown as { file?: TFile | null; save?(): Promise<void> };
    if (view.file?.path === note.path) await view.save?.();
  }
  let added = 0;
  await app.vault.process(note, (text) => {
    const next = addFinished(text, groups);
    added = next.added;
    return next.text;
  });
  return { added, path: note.path };
}
