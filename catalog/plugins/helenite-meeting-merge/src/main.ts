// Meeting Merge: one note per meeting. Finds meeting notes written twice (match.ts), merges them (merge.ts) and combines
// several generated summaries in a note into one block (summary.ts). This file is the Obsidian glue and the public API.
import { Platform, Plugin, TFile, parseYaml, type MarkdownPostProcessorContext, type WorkspaceLeaf } from 'obsidian';
import { COMMAND_TIMEOUT_MS, runCommand } from './command';
import { findBlocks, splitFrontmatter } from './markdown';
import { findDuplicates, linkTarget, toMeetingNote, type Candidate, type MeetingNote } from './match';
import { chooseSurvivor, mergeBodies, mergeFrontmatter, rebaseLinks, relativePath, rewriteLinks } from './merge';
import { isMeeting, mergeSettings, type Settings } from './settings';
import { MeetingMergeSettingTab } from './settings-tab';
import { SUMMARY, cleanCommandOutput, commandPrompt, modelFreeSummary, sourceBlocks, sourceHash, sourceNames, sourceRanges, summaryContent, writeSummary } from './summary';
import { confirm, notify } from './ui';
import { ReviewView, VIEW_TYPE } from './view';

/** A candidate pair as the API and the review view see it. */
export interface DuplicatePair extends Candidate {
  /** The file names (without `.md`) of `a` and `b`. */
  titles: [string, string];
  /** The marker blocks each note has, filled or not. */
  blocks: [string[], string[]];
  /** Which of the two a merge keeps. */
  survivor: string;
}

export interface MergeResult {
  survivor: string;
  /** The note that was moved to the trash. */
  removed: string;
  /** Other notes whose links to the removed note now point at the survivor. */
  linksUpdated: string[];
}

export interface SummarizeResult {
  path: string;
  written: boolean;
  /** Why nothing was written, or which generator wrote it. */
  reason: 'fewer than two sources' | 'unchanged' | 'model-free' | 'command';
  sources: string[];
}

const AUTO_DELAY_MS = 2000;
const PREFIX = '[meeting-merge]';
const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export default class MeetingMergePlugin extends Plugin {
  settings: Settings = mergeSettings(null);
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** The source hash last written per note, so a write of ours never starts another. */
  private written = new Map<string, string>();
  private running = new Set<string>();

  async onload(): Promise<void> {
    this.settings = mergeSettings(await this.loadData());
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new ReviewView(leaf, this));
    this.addCommand({ id: 'find-duplicates', name: 'Find duplicate meetings', callback: () => void this.openReview(false) });
    this.addCommand({ id: 'find-duplicates-sidebar', name: 'Open duplicate meetings in right sidebar', callback: () => void this.openReview(true) });
    this.addCommand({
      id: 'summarize-note',
      name: 'Combine summaries in this note',
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !this.isMeetingFile(file)) return false;
        if (!checking) void this.summarizeCommand(file.path);
        return true;
      },
    });
    this.addCommand({ id: 'summarize-all', name: 'Combine summaries in all meetings', callback: () => void this.summarizeAll() });
    this.addSettingTab(new MeetingMergeSettingTab(this.app, this));
    this.registerEvent(this.app.vault.on('modify', (file) => this.scheduleSummary(file)));
    this.registerMarkdownPostProcessor((el, ctx) => this.foldSources(el, ctx));
    this.register(() => {
      for (const t of this.timers.values()) clearTimeout(t);
      this.timers.clear();
    });
  }

  async update(patch: Partial<Settings>): Promise<void> {
    Object.assign(this.settings, patch);
    await this.saveData(this.settings);
  }

  async resetSettings(): Promise<void> {
    this.settings = mergeSettings(null);
    await this.saveData(this.settings);
  }

  // ---- The public API: app.plugins.plugins['helenite-meeting-merge'].findDuplicates() and so on. ----

  /** Every pair of meeting notes that look like the same meeting, newest first. */
  async findDuplicates(): Promise<DuplicatePair[]> {
    const notes = this.meetingNotes();
    const byPath = new Map(notes.map((n) => [n.path, n]));
    const pairs = findDuplicates(notes, { timeWindow: this.settings.timeWindow, titleThreshold: this.settings.titleThreshold });
    const blockNames = async (path: string) => {
      const file = this.app.vault.getFileByPath(path);
      return file ? [...new Set(findBlocks(await this.app.vault.cachedRead(file)).map((b) => b.name))] : [];
    };
    return Promise.all(
      pairs.map(async (p) => {
        const a = byPath.get(p.a)!;
        const b = byPath.get(p.b)!;
        return { ...p, titles: [a.basename, b.basename], blocks: [await blockNames(p.a), await blockNames(p.b)], survivor: chooseSurvivor(a, b).survivor.path } as DuplicatePair;
      }),
    );
  }

  /**
   * Merges two notes of one meeting: the survivor (event id, then more attendees, then older) gets the other's
   * properties, marker blocks and human-written lines; links to the other point at the survivor; the other goes to the
   * trash. Then the survivor's summary is combined again. Refuses unless both are meeting notes that findDuplicates()
   * offers as a pair.
   */
  async merge(pathA: string, pathB: string): Promise<MergeResult> {
    const fa = this.requireMeeting(pathA);
    const fb = this.requireMeeting(pathB);
    if (fa === fb) throw new Error('A note cannot be merged with itself.');
    const pairs = await this.findDuplicates();
    if (!pairs.some((p) => (p.a === fa.path && p.b === fb.path) || (p.a === fb.path && p.b === fa.path))) {
      throw new Error(`${fa.path} and ${fb.path} are not a duplicate pair: only pairs findDuplicates() offers can be merged.`);
    }
    const { survivor: s, loser: l } = chooseSurvivor(this.toNote(fa), this.toNote(fb));
    const survivor = this.requireFile(s.path);
    const loser = this.requireFile(l.path);
    const loserText = await this.app.vault.read(loser);
    const { frontmatter, body: loserOwnBody } = splitFrontmatter(loserText);
    // Read the loser's properties from its text, not the cache, which may lag a write just made.
    let loserProps: Record<string, unknown> = {};
    if (frontmatter) {
      const yaml = frontmatter.replace(/^---\r?\n/, '').replace(/\r?\n?---[ \t]*\r?\n?$/, '');
      const parsed = parseYaml(yaml);
      if (parsed && typeof parsed === 'object') loserProps = parsed as Record<string, unknown>;
    }
    const mc = this.app.metadataCache;
    const isLoser = (from: string) => (target: string) => {
      const dest = mc.getFirstLinkpathDest(target, from) ?? mc.getFirstLinkpathDest(target.replace(/\.md$/i, ''), from);
      return dest?.path === loser.path;
    };
    const targets = (from: string) => ({ wiki: mc.fileToLinktext(survivor, from, true), markdown: survivor.path });
    // The loser's relative markdown links and embeds, repointed so they still reach their files from the survivor's folder.
    const loserBody =
      (survivor.parent?.path ?? '') === (loser.parent?.path ?? '')
        ? loserOwnBody
        : rebaseLinks(loserOwnBody, (p) => {
            const dest = mc.getFirstLinkpathDest(p, loser.path);
            return !dest || mc.getFirstLinkpathDest(p, survivor.path) === dest ? null : relativePath(survivor.path, dest.path);
          });
    const linking = Object.entries(mc.resolvedLinks)
      .filter(([from, to]) => to[loser.path] && from !== loser.path && from !== survivor.path)
      .map(([from]) => from);

    let mergedBody = '';
    await this.app.vault.process(survivor, (text) => {
      const own = splitFrontmatter(text);
      mergedBody = rewriteLinks(mergeBodies(own.body, loserBody), isLoser(survivor.path), targets(survivor.path));
      return own.frontmatter + mergedBody;
    });
    await this.app.fileManager.processFrontMatter(survivor, (fm: Record<string, unknown>) => {
      const merged = mergeFrontmatter(fm, loserProps);
      // Drop `Merge-Kept` entries that are the loser, by their full link target: a note of the same name elsewhere stays.
      const loserPath = loser.path.replace(/\.md$/i, '').toLowerCase();
      const isLoserEntry = (v: unknown) => {
        const target = linkTarget(String(v));
        return target === loserPath || isLoser(survivor.path)(target);
      };
      if (Array.isArray(merged['Merge-Kept'])) merged['Merge-Kept'] = (merged['Merge-Kept'] as unknown[]).filter((v) => !isLoserEntry(v));
      for (const [k, v] of Object.entries(merged)) fm[k] = v;
    });
    const updated: string[] = [];
    for (const from of linking) {
      const file = this.app.vault.getFileByPath(from);
      if (!file) continue;
      await this.app.vault.process(file, (text) => rewriteLinks(text, isLoser(from), targets(from)));
      updated.push(from);
    }
    // Another writer (a sync tool writing whole files) may have replaced the survivor meanwhile; then the loser stays.
    if (!splitFrontmatter(await this.app.vault.read(survivor)).body.includes(mergedBody.trim())) {
      const msg = `${survivor.path} changed while merging, so ${loser.path} was not moved to the trash. Check both notes and merge again.`;
      notify(msg, 'error');
      throw Object.assign(new Error(msg), { notified: true });
    }
    const fm = this.app.fileManager as unknown as { trashFile?: (f: TFile) => Promise<void> };
    if (typeof fm.trashFile === 'function') await fm.trashFile(loser);
    else await this.app.vault.trash(loser, true);
    try {
      await this.summarize(survivor.path);
    } catch (e) {
      console.warn(PREFIX, 'merged, but could not combine the summaries', e);
    }
    return { survivor: survivor.path, removed: loser.path, linksUpdated: updated };
  }

  /** Remembers in both notes (`Merge-Kept`) that they are different meetings, so they are not offered again. Meeting notes only. */
  async keepSeparate(pathA: string, pathB: string): Promise<void> {
    const fa = this.requireMeeting(pathA);
    const fb = this.requireMeeting(pathB);
    const remember = async (file: TFile, other: TFile) => {
      const link = `[[${this.app.metadataCache.fileToLinktext(other, file.path, true)}]]`;
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
        const cur = fm['Merge-Kept'];
        const list = Array.isArray(cur) ? [...cur] : cur ? [cur] : [];
        if (!list.some((v) => linkTarget(String(v)) === linkTarget(link) || linkTarget(String(v)) === other.basename.toLowerCase())) list.push(link);
        fm['Merge-Kept'] = list;
      });
    };
    await remember(fa, fb);
    await remember(fb, fa);
  }

  /**
   * Writes the combined summary block of a note with two or more filled source blocks, and its `Summary-Sources` and
   * `Summary-Hash` properties. With `force: false` it does nothing while the sources are unchanged.
   */
  async summarize(path: string, o: { force?: boolean } = {}): Promise<SummarizeResult> {
    const file = this.requireFile(path);
    const text = await this.app.vault.read(file);
    const blocks = sourceBlocks(text, this.settings.sources);
    const sources = sourceNames(blocks);
    if (blocks.length < 2) return { path, written: false, reason: 'fewer than two sources', sources };
    const hash = sourceHash(blocks);
    const hasSummary = findBlocks(splitFrontmatter(text).body).some((b) => b.name === SUMMARY);
    const saved = this.app.metadataCache.getFileCache(file)?.frontmatter?.['Summary-Hash'];
    if (o.force === false && hasSummary && (saved === hash || this.written.get(path) === hash)) return { path, written: false, reason: 'unchanged', sources };
    if (this.running.has(path)) return { path, written: false, reason: 'unchanged', sources };
    this.running.add(path);
    try {
      const { summary, by } = await this.generate(blocks);
      this.written.set(path, hash);
      await this.app.vault.process(file, (cur) => writeSummary(cur, summaryContent(summary, blocks)));
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
        fm['Summary-Sources'] = sources;
        fm['Summary-Hash'] = hash;
      });
      return { path, written: true, reason: by, sources };
    } finally {
      this.running.delete(path);
    }
  }

  // ---- Everything else. ----

  isMeetingFile(file: TFile): boolean {
    return file.extension === 'md' && isMeeting(file.path, this.app.metadataCache.getFileCache(file)?.frontmatter, this.settings);
  }

  private toNote(file: TFile): MeetingNote {
    return toMeetingNote(file.path, this.app.metadataCache.getFileCache(file)?.frontmatter, file.stat.ctime, this.settings);
  }

  meetingNotes(): MeetingNote[] {
    return this.app.vault.getMarkdownFiles().filter((f) => this.isMeetingFile(f)).map((f) => this.toNote(f));
  }

  private requireFile(path: string): TFile {
    const file = this.app.vault.getFileByPath(path);
    if (!file || file.extension !== 'md') throw new Error(`No note at ${path}.`);
    return file;
  }

  private requireMeeting(path: string): TFile {
    const file = this.requireFile(path);
    if (!this.isMeetingFile(file)) throw new Error(`${path} is not a meeting note.`);
    return file;
  }

  private async generate(blocks: ReturnType<typeof sourceBlocks>): Promise<{ summary: string; by: 'model-free' | 'command' }> {
    if (this.settings.generator === 'command' && Platform.isDesktopApp && this.settings.command.trim()) {
      try {
        const adapter = this.app.vault.adapter as { getBasePath?: () => string };
        const out = await runCommand(this.settings.command, commandPrompt(blocks), { cwd: adapter.getBasePath?.(), timeoutMs: COMMAND_TIMEOUT_MS });
        return { summary: cleanCommandOutput(out), by: 'command' };
      } catch (e) {
        console.warn(PREFIX, `the summary command failed (${errorText(e)}); used the model-free summary instead`);
      }
    }
    return { summary: modelFreeSummary(blocks), by: 'model-free' };
  }

  async openReview(sidebar: boolean): Promise<void> {
    const ws = this.app.workspace;
    const open = ws.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = open ?? (sidebar ? ws.getRightLeaf(false) : ws.getLeaf('tab'));
    if (!leaf) return;
    if (!open) await leaf.setViewState({ type: VIEW_TYPE, state: {}, active: true });
    ws.revealLeaf(leaf);
  }

  private async summarizeCommand(path: string): Promise<void> {
    try {
      const r = await this.summarize(path);
      if (r.written) notify(`Combined the summaries${r.reason === 'command' ? ' with the summary command' : ''}.`, 'success');
      else notify(r.sources.length ? 'This note has only one filled summary; there is nothing to combine.' : 'This note has no filled summaries to combine.');
    } catch (e) {
      notify(`Could not combine the summaries: ${errorText(e)}`, 'error');
    }
  }

  /** Counts the notes whose summary is missing or out of date, asks, then combines them with a progress notice. */
  async summarizeAll(): Promise<void> {
    const todo: string[] = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!this.isMeetingFile(file)) continue;
      const text = await this.app.vault.cachedRead(file);
      const blocks = sourceBlocks(text, this.settings.sources);
      if (blocks.length < 2) continue;
      const saved = this.app.metadataCache.getFileCache(file)?.frontmatter?.['Summary-Hash'];
      const hasSummary = findBlocks(text).some((b) => b.name === SUMMARY);
      if (!hasSummary || saved !== sourceHash(blocks)) todo.push(file.path);
    }
    if (!todo.length) {
      notify('Every meeting note with two or more summaries already has an up-to-date combined summary.');
      return;
    }
    const n = todo.length;
    const ok = await confirm(this.app, {
      title: 'Combine summaries',
      message: `Combine the summaries in ${n} meeting note${n === 1 ? '' : 's'}? Each gets a Summary block and two properties; nothing else in the notes changes.`,
      action: 'Combine summaries',
    });
    if (!ok) return;
    const progress = notify(`Combining summaries: 0 of ${n}`, 'info', 0);
    let done = 0;
    const failed: string[] = [];
    for (const path of todo) {
      try {
        await this.summarize(path);
      } catch (e) {
        failed.push(path);
        console.warn(PREFIX, `could not combine the summaries in ${path}`, e);
      }
      progress.setText(`Combining summaries: ${++done} of ${n}`);
    }
    progress.hide();
    if (failed.length) notify(`Combined summaries in ${n - failed.length} of ${n} notes. ${failed.length} failed; see the console.`, 'error');
    else notify(`Combined summaries in ${n} note${n === 1 ? '' : 's'}.`, 'success');
  }

  /** After a meeting note changes, combine its summaries again once the writes have settled, if its sources changed. */
  private scheduleSummary(file: unknown): void {
    if (!this.settings.autoOnModify || !(file instanceof TFile) || file.extension !== 'md') return;
    const path = file.path;
    clearTimeout(this.timers.get(path));
    this.timers.set(
      path,
      setTimeout(() => {
        this.timers.delete(path);
        const now = this.app.vault.getFileByPath(path);
        if (!now || !this.isMeetingFile(now) || this.running.has(path)) return;
        this.summarize(path, { force: false }).catch((e) => console.warn(PREFIX, `could not combine the summaries in ${path}`, e));
      }, AUTO_DELAY_MS),
    );
  }

  /** Reading view: source sections start collapsed under their heading, in notes with a combined summary. */
  private foldSources(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    if (!this.settings.foldSources) return;
    const file = this.app.vault.getFileByPath(ctx.sourcePath);
    if (!file || !this.isMeetingFile(file)) return;
    const info = ctx.getSectionInfo(el);
    if (!info || !findBlocks(info.text).some((b) => b.name === SUMMARY)) return;
    for (const r of sourceRanges(info.text, this.settings.sources)) {
      if (info.lineStart === r.heading) {
        el.addClass('meeting-merge-source-heading');
        el.setAttr('title', 'Show or hide the source summaries');
        el.addEventListener('click', () => {
          const view = el.closest('.markdown-preview-view');
          view?.toggleClass('meeting-merge-sources-open', !view.hasClass('meeting-merge-sources-open'));
        });
      } else if (info.lineStart > r.heading && info.lineStart <= r.to) el.addClass('meeting-merge-source-body');
    }
  }
}
