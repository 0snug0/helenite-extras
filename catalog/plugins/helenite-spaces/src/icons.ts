// Picks an icon by name, from every icon Helenite has.
import { getIconIds } from 'obsidian';
import { ui } from 'helenite';

/** Shown before anything is typed. */
const FIRST = [
  'folder', 'table-2', 'list-checks', 'star', 'heart', 'flag', 'map', 'plane',
  'briefcase', 'house', 'graduation-cap', 'book-open', 'pen-line', 'lightbulb', 'code', 'bug',
  'users', 'calendar', 'music', 'camera', 'utensils', 'dumbbell', 'wallet', 'archive',
];
const MOST = 48;

/** Those whose name starts with what was typed come first. */
export function findIcons(all: readonly string[], typed: string): string[] {
  const words = typed.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
  if (!words.length) return FIRST;
  return all
    .filter((id) => words.every((w) => id.includes(w)))
    .sort((a, b) => Number(!a.startsWith(words[0]!)) - Number(!b.startsWith(words[0]!)) || a.length - b.length || a.localeCompare(b))
    .slice(0, MOST);
}

export function pickIcon(at: HTMLElement, value: string, onPick: (icon: string) => void): void {
  const all = [...new Set(getIconIds().map((id) => id.replace(/^lucide-/, '')))];
  const pop = ui.popover(at, { label: 'Icon' });
  const draw = (typed: string): void => {
    grid.empty();
    const icons = findIcons(all, typed);
    if (!icons.length) return void ui.emptyState(grid, 'No icon with that name.', { variant: 'pane' });
    ui.pickerGrid(grid, {
      label: 'Icon',
      value,
      options: icons.map((icon) => ({ value: icon, label: icon.replace(/-/g, ' '), icon })),
      onChange: (icon) => {
        value = icon;
        onPick(icon);
      },
    });
  };
  ui.searchInput(pop.body, { placeholder: 'Find an icon', onSearch: draw });
  const grid = pop.body.createDiv({ cls: 'spaces-icons' });
  draw('');
}
