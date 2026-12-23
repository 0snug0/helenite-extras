// One row of the list: the name over where it is, with an icon saying which kind of match it is.
import { setIcon, setTooltip } from 'obsidian';
import type { HeadingRow, Row } from './match';

function draw(el: HTMLElement, title: string, note: string, icon: string, label: string): void {
  el.classList.add('mod-complex');
  const content = el.createDiv({ cls: 'suggestion-content' });
  content.createDiv({ cls: 'suggestion-title', text: title }).setAttribute('title', title);
  if (note) content.createDiv({ cls: 'suggestion-note', text: note }).setAttribute('title', note);
  const flair = el.createDiv({ cls: 'suggestion-aux' }).createSpan({ cls: 'suggestion-flair' });
  setIcon(flair, icon);
  setTooltip(flair, label);
}

const day = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function drawNote(el: HTMLElement, { kind, candidate, title }: Row): void {
  if (kind === 'session') return draw(el, title, `Agent session · ${day(candidate.session!.created)}`, 'messages-square', 'Agent session');
  if (kind === 'note') return draw(el, title, candidate.folder, 'file-text', 'Note');
  draw(el, title, [`Alias of ${candidate.name}`, candidate.folder].filter(Boolean).join(' · '), 'forward', 'Alias');
}

export function drawHeading(el: HTMLElement, row: HeadingRow, note: string): void {
  draw(el, row.heading, [note, ...row.parents.filter((p) => p !== note)].join(' › '), `heading-${row.level}`, `Heading ${row.level}`);
}
