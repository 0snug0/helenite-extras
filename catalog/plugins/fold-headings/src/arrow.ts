// The arrow in the margin of a heading: the same button while reading and while editing.
import { setIcon, setTooltip } from 'obsidian';
import { ui } from 'helenite';

const CLASS = 'fold-headings-arrow';

function show(el: HTMLElement, folded: boolean): void {
  const label = folded ? 'Unfold' : 'Fold';
  setIcon(el, folded ? 'chevron-right' : 'chevron-down');
  setTooltip(el, label);
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-expanded', String(!folded));
}

export function addArrow(parent: HTMLElement, folded: boolean, onClick: () => void): HTMLElement {
  const { el } = ui.button(parent, { variant: 'icon', icon: 'chevron-down', label: 'Fold', onClick });
  el.classList.add(CLASS);
  // The cursor stays where it is in the note.
  el.addEventListener('mousedown', (e) => e.preventDefault());
  show(el, folded);
  return el;
}

/** Turns the arrow in place, so the keyboard stays on it. */
export function turnArrow(el: HTMLElement, folded: boolean): void {
  if (el.getAttribute('aria-expanded') === String(!folded)) return;
  show(el, folded);
}

export const arrowIn = (heading: HTMLElement): HTMLElement | null => heading.querySelector<HTMLElement>(`:scope > .${CLASS}`);
