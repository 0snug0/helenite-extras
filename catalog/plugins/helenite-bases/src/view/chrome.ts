// The header of a base and the line under its rows.
import { setIcon, setTooltip } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import type { BaseView, ViewKind } from '../file/base-file';
import type { Session } from './session';

export interface Head {
  name: string;
  view: BaseView;
  views: BaseView[];
  /** Null over notes. */
  cloud: 'reached' | 'saving' | 'not reached' | null;
  compact: boolean;
  filterOpen: boolean;
  canAdd: boolean;
  pick(view: string): void;
  filter(): void;
  columns(): void;
  more(): MenuItemSpec[];
  add(): void;
}

const CLOUD = {
  reached: ['cloud-check', 'All changes saved.'],
  saving: ['cloud-upload', 'Saving…'],
  'not reached': ['cloud-off', 'Not reached now.'],
} as const;

export function drawHead(head: HTMLElement, o: Head): void {
  const name = head.createDiv({ cls: 'bases-name' });
  setTooltip(name.createEl('strong', { text: o.name }), o.name);
  if (o.cloud) {
    const [icon, said] = CLOUD[o.cloud];
    const el = name.createSpan({ cls: 'bases-cloud' });
    setIcon(el, icon);
    setTooltip(el, `Kept online in Cloudflare. ${said}`);
  }
  const end = head.createDiv({ cls: 'bases-actions hel-toolbar-end' });
  const many = (kind: ViewKind) => o.views.filter((v) => v.kind === kind).length > 1;
  if (many('table') || many('board')) {
    ui.dropdown(end, { label: 'View', compact: true, options: o.views.map((v) => ({ value: String(v.at), text: v.name })), value: String(o.view.at), onChange: o.pick });
  } else {
    ui.segmented<ViewKind>(end, { ariaLabel: 'View', options: [{ value: 'table', text: 'Table', icon: 'table-2' }, { value: 'board', text: 'Board', icon: 'square-kanban' }], value: o.view.kind, onChange: o.pick });
  }
  ui.button(end, { icon: 'list-filter', label: 'Filter', variant: 'icon', pressed: o.filterOpen, onClick: o.filter });
  if (!o.compact) ui.button(end, { icon: 'columns-3', label: 'Columns', variant: 'icon', onClick: o.columns });
  ui.moreButton(end, o.more, 'More');
  ui.button(end, { icon: 'plus', label: o.cloud ? 'Add a row' : 'Add a note', variant: 'icon', disabled: !o.canAdd, onClick: o.add });
}

export function drawFoot(el: HTMLElement, s: Session): void {
  const n = (x: number) => x.toLocaleString();
  el.createSpan({ text: s.more ? `${n(s.rows.length)} of ${n(s.matching)} rows` : `${n(s.matching)} of ${n(Math.max(s.all, s.matching))} rows` });
  if (s.more) ui.button(el, { text: 'Show more', variant: 'link', onClick: () => void s.readMore() });
  if (s.saving) el.createSpan({ cls: 'bases-saved', text: 'Saving…' });
  else if (s.savedAt && !s.trouble) {
    const saved = el.createSpan({ cls: 'bases-saved', text: 'Saved' });
    const say = () => {
      const m = Math.round((Date.now() - s.savedAt) / 60_000);
      setTooltip(saved, m < 1 ? 'Saved just now' : `Saved ${m} ${m === 1 ? 'minute' : 'minutes'} ago`);
    };
    say();
    saved.addEventListener('pointerenter', say);
  }
}
