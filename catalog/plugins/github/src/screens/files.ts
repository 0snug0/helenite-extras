// The Files part of a pull request: one closed row per file, its lines drawn when it is first opened.
// Names and lines are other people's text: drawn as text only.
import { setIcon, setTooltip } from 'obsidian';
import { ui } from 'helenite';
import { parseDiff } from '../../../changes/src/lines';
import { cutDiff, type FilePart } from '../diff-files';
import type { PullDetail, PullFile } from '../parse';
import type { ScreenEnv } from '../view/types';

/** How many files GitHub is asked for. */
const LISTED = 100;
/** How many files are drawn at first; a button under them draws as many again. */
const FILES = 50;
/** How many lines of a file are drawn at first. */
const LINES = 200;

const ICON: Record<string, { icon: string; label: string }> = {
  added: { icon: 'file-plus', label: 'New' },
  removed: { icon: 'file-minus', label: 'Deleted' },
  renamed: { icon: 'file-symlink', label: 'Renamed' },
  copied: { icon: 'file-symlink', label: 'Copied' },
};
const CHANGED = { icon: 'file-pen', label: 'Changed' };

export function drawFiles(main: HTMLElement, pr: PullDetail, env: ScreenEnv): void {
  ui.sectionHeading(main, { title: 'Files', level: 3, extra: `${pr.files.length}` });
  if (!pr.files.length) return void ui.emptyState(main, 'No files changed.', { variant: 'inline' });
  const parts = cutDiff(pr.diff, pr.files, pr.diffTruncated);
  const list = main.createDiv({ cls: 'github-files' });
  const draw = (from: number) => {
    const to = Math.max(from + FILES, env.kept.get('files') ?? 0);
    for (const file of pr.files.slice(from, to)) drawFile(list, pr, file, parts.get(file.path), env);
    const left = pr.files.length - to;
    if (left <= 0) return;
    const more = ui.button(list, {
      text: `Show ${Math.min(FILES, left)} more ${left === 1 ? 'file' : 'files'}`,
      icon: 'chevron-down',
      onClick: () => {
        more.el.remove();
        env.kept.set('files', to + FILES);
        draw(to);
        list.querySelectorAll<HTMLElement>('.hel-card-head')[to]?.focus({ preventScroll: true });
      },
    });
    more.el.addClass('github-files-more');
  };
  draw(0);
  if (pr.files.length === LISTED) main.createDiv({ cls: 'github-note', text: `The first ${LISTED} files are listed.` });
}

function drawFile(list: HTMLElement, pr: PullDetail, file: PullFile, part: FilePart | undefined, env: ScreenEnv): void {
  const counts = `+${file.additions} −${file.deletions}`;
  const closed = part?.is === 'binary' ? 'Not text' : part?.is === 'cut' ? `${counts} · Too large to show here` : '';
  const key = `file:${file.path}`;
  let drawn = false;
  const card = ui.disclosure(list, {
    title: file.path,
    compact: true,
    summary: closed || counts,
    open: !closed && env.kept.has(key),
    onToggle: (open) => {
      if (closed) return;
      card.setOpen(open);
      if (!open) return void env.kept.delete(key);
      env.kept.set(key, env.kept.get(key) ?? LINES);
      fill();
    },
  });
  card.titleEl.setAttr('title', file.path);
  const { icon, label } = ICON[file.status] ?? CHANGED;
  const says = part?.is === 'text' && part.from ? `Renamed from ${part.from}` : label;
  const sign = card.lead.createSpan({ attr: { role: 'img', 'aria-label': says } });
  setIcon(sign, icon);
  setTooltip(sign, says);

  const fill = () => {
    if (drawn) return;
    drawn = true;
    if (part?.is !== 'text') return void card.body.createDiv({ cls: 'github-note', text: 'GitHub sent no lines for this file.' });
    if (part.from) card.body.createDiv({ cls: 'github-note', text: `Renamed from ${part.from}` });
    // GitHub does not say how long the file is, so nothing stands for the lines after the last change.
    const lines = parseDiff(part.diff, 0) ?? [];
    if (lines.some((l) => l.kind !== 'gap')) {
      const code = card.body.createDiv({ cls: 'github-code' });
      ui.diff(code, lines, { label: `Changed lines, ${file.path}`, limit: Math.max(LINES, env.kept.get(key) ?? 0) });
      // What "show more lines" brought stays after a redraw.
      code.addEventListener('click', () => env.kept.has(key) && env.kept.set(key, code.querySelectorAll('.hel-diff-line, .hel-diff-gap').length));
    } else if (!part.from) {
      const empty = file.status === 'added' || file.status === 'removed';
      card.body.createDiv({ cls: 'github-note', text: empty ? 'This file is empty.' : 'No lines changed.' });
    }
  };

  if (!closed) return void (env.kept.has(key) && fill());
  // Nothing to open, so its head is not a button.
  card.el.addClass('is-closed-file');
  for (const a of ['role', 'tabindex', 'aria-expanded', 'aria-controls']) card.head.removeAttribute(a);
  if (part?.is !== 'cut' || !pr.url) return;
  ui.button(card.head, { icon: 'arrow-up-right', label: 'Open on GitHub', variant: 'icon', onClick: () => void window.open(`${pr.url}/files`) });
}
