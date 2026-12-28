// Draws which files are changed in another copy too: the line above the files, and the icon at the end of a file's row.
import { setIcon, setTooltip } from 'obsidian';
import { ui } from 'helenite';
import { basename } from 'path';
import type { Tickets } from '../../worktrees/src/sort';
import { labels, type Copy } from './copies';
import { tooltip, type Place } from './shared';

const ICON = 'git-compare';

/** The line under the counts. `unread` are the names of the copies that could not be checked. */
export function drawSummary(parent: HTMLElement, text: string, unread: readonly string[]): void {
  const line = parent.createDiv({ cls: 'changes-also' });
  setIcon(line.createSpan({ attr: { 'aria-hidden': 'true' } }), ICON);
  line.createSpan({ text });
  if (unread.length) setTooltip(line, `Could not be checked: ${unread.join(', ')}`);
}

/** The icon in a file's `head`: who else changes the file, and the way there. With several places it asks which. */
export function drawPlaces(head: HTMLElement, key: string, places: readonly Place[], copies: readonly Copy[], tickets: Tickets | null, go: (to: Place) => void): void {
  const label = tooltip(places, copies, tickets);
  const button = ui.button(head, {
    variant: 'icon',
    icon: ICON,
    label,
    onClick: () => {
      if (places.length === 1) return go(places[0]!);
      const names = labels(copies, tickets);
      const { left, bottom } = button.el.getBoundingClientRect();
      const items = places.map((p) => {
        const name = names.get(p.copy) ?? basename(p.copy);
        return { title: name, tooltip: name, onClick: () => go(p) };
      });
      ui.menu(items, { x: left, y: bottom }, { doc: head.ownerDocument });
    },
  });
  button.el.addClass('changes-elsewhere');
  // The focus comes back to it when the files are drawn again.
  button.el.dataset.noteFocus = `also:${key}`;
  setTooltip(button.el, label);
}
