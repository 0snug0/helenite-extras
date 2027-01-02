// The rows of the inbox list.
import { ui } from 'helenite';
import { setIcon } from 'obsidian';
import { bundleIcon, isUnread, NEWSLETTERS } from '../../bundles';
import type { ScreenContext } from '../../screen';
import type { MailStore } from '../../store/db';
import type { Message } from '../../store/types';
import { marksFor, under } from '../marks';
import { dayAndTime, lineOf, mailboxOf, senderName, shortTime, subjectOf } from '../words';
import { bundleLine, PINNED, type Group, type Item } from './groups';

export type Commands = ReturnType<MailStore['commands']>;

export interface RowsContext extends ScreenContext {
  store: MailStore;
  commands: Commands;
  narrow: boolean;
  now: number;
  /** Shows done and snoozed mail as such. */
  searching: boolean;
}

/** The first letter or digit of a name. */
export const letterOf = (name: string): string => name.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? '?';

/** How a command went, as its row's icon and line. */
export function commandLook({ kind, state, reason }: { kind: string; state: string; reason: string | null }): { icon: string; text: string } {
  if (state === 'done') return { icon: 'check', text: kind === 'ticket' ? 'Ticket created' : 'Answered' };
  if (state === 'running') return { icon: 'loader-circle', text: 'Running' };
  return { icon: 'x', text: reason || 'Did not finish' };
}

interface Look {
  key: string;
  title: string;
  line: string;
  /** A letter in the accent colour, for a person, or else an icon. */
  letter?: string;
  icon?: string;
  unread: boolean;
  /** At the end of the row, until the pointer shows the actions there. */
  end: { text?: string; icon?: string; label?: string };
  messages: Message[];
  onClick(): void;
}

/** Not `ui.listRow`: that has no round face and no time that gives its place to the actions, which the design draws. */
function drawRow(parent: HTMLElement, ctx: RowsContext, look: Look): HTMLElement {
  const marks = marksFor(ctx.store, look.messages);
  const row = parent.createDiv({ cls: 'private-mail-row', attr: { role: 'button', tabindex: '0' } });
  row.toggleClass('is-unread', look.unread);
  row.dataset.row = look.key;
  row.addEventListener('click', () => look.onClick());
  row.addEventListener('keydown', (e) => {
    // A key on an action stays with the action.
    if (e.target !== row || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    look.onClick();
  });
  row.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    ui.menu(marks.map((m) => ({ title: m.label, icon: m.icon, onClick: () => m.run({ x: e.clientX, y: e.clientY }, row.ownerDocument) })), e);
  });

  // The title says who it is, so the circle is only decoration.
  const face = row.createSpan({ cls: 'private-mail-face', attr: { 'aria-hidden': 'true' } });
  if (look.icon) setIcon(face, look.icon);
  else {
    face.addClass('is-person');
    face.setText(look.letter ?? '?');
  }
  const lines = row.createDiv({ cls: 'private-mail-lines' });
  lines.createDiv({ cls: 'private-mail-title', text: look.title });
  lines.createDiv({ cls: 'private-mail-line', text: look.line });

  const end = row.createSpan({ cls: 'private-mail-end' });
  if (look.end.icon) {
    const icon = end.createSpan({ cls: 'private-mail-end-icon' });
    setIcon(icon, look.end.icon);
    if (look.end.label) icon.setAttrs({ role: 'img', 'aria-label': look.end.label });
  }
  if (look.end.text) end.createSpan({ text: look.end.text });

  const actions = row.createDiv({ cls: 'private-mail-actions' });
  // A click on an action is not a click on the row.
  actions.addEventListener('click', (e) => e.stopPropagation());
  for (const m of marks) {
    const { el } = ui.button(actions, { icon: m.icon, label: m.label, variant: 'icon', onClick: () => m.run(under(el), el.ownerDocument) });
    el.dataset.action = m.id;
  }
  return row;
}

function endOf(m: Message, ctx: RowsContext): Look['end'] {
  if (!ctx.searching) return m.pinned ? { icon: 'pin', label: 'Pinned' } : { text: shortTime(m.at, ctx.now) };
  const text = shortTime(m.at, ctx.now);
  if (m.doneAt !== null) return { text, icon: 'check', label: 'Done' };
  if ((m.snoozedUntil ?? 0) > ctx.now) return { text, icon: 'clock', label: `Snoozed until ${dayAndTime(m.snoozedUntil!, ctx.now)}` };
  return m.pinned ? { text, icon: 'pin', label: 'Pinned' } : { text };
}

function drawMail(parent: HTMLElement, ctx: RowsContext, m: Message, inBundle: boolean): void {
  const command = ctx.commands.get(m.id);
  const look = command && commandLook(command);
  const name = senderName(m);
  const row = drawRow(parent, ctx, {
    key: m.id,
    title: look ? `You: ${subjectOf(m)}` : name,
    line: look ? `${look.text} · Commands` : inBundle ? `${subjectOf(m)} · ${mailboxOf(m.sentTo)}` : lineOf(m),
    letter: letterOf(name),
    icon: look?.icon,
    unread: isUnread(m, !!command),
    end: endOf(m, ctx),
    messages: [m],
    onClick: () => ctx.go({ screen: 'message', id: m.id }),
  });
  row.toggleClass('is-inside', inBundle);
  const extra = parent.createDiv({ cls: 'private-mail-under' });
  extra.toggleClass('is-inside', inBundle);
  ctx.slots.row.draw(extra, { id: m.id, go: ctx.go, redraw: ctx.redraw });
  if (!extra.hasChildNodes()) extra.remove();
}

function drawBundle(parent: HTMLElement, ctx: RowsContext, item: Item): void {
  const { open } = ctx.inbox;
  const isOpen = open.has(item.key);
  const row = drawRow(parent, ctx, {
    key: item.key,
    title: `${item.bundle} · ${item.messages.length}`,
    line: bundleLine(item.messages, ctx.narrow),
    icon: bundleIcon(item.bundle!),
    unread: item.messages.some((m) => isUnread(m, false)),
    end: { icon: isOpen ? 'chevron-up' : 'chevron-down' },
    messages: item.messages,
    onClick: () => {
      if (!open.delete(item.key)) open.add(item.key);
      ctx.redraw();
    },
  });
  row.setAttribute('aria-expanded', String(isOpen));
  if (isOpen) for (const m of item.messages) drawMail(parent, ctx, m, true);
}

export function drawGroups(parent: HTMLElement, ctx: RowsContext, groups: readonly Group[]): void {
  // The digest shows once, under the newest newsletters that have one.
  let digest = !ctx.searching;
  for (const group of groups) {
    const heading = ui.sectionHeading(parent, { title: group.title, level: 3 });
    heading.el.addClass('private-mail-day');
    const box = parent.createDiv({ cls: 'private-mail-group' });
    for (const item of group.items) {
      // One message needs no fold: a click on it opens it.
      if (item.messages.length > 1) drawBundle(box, ctx, item);
      else drawMail(box, ctx, item.messages[0]!, false);
      if (!digest || item.bundle !== NEWSLETTERS || group.title === PINNED) continue;
      const extra = box.createDiv({ cls: 'private-mail-under' });
      ctx.slots.newsletters.draw(extra, { ids: item.messages.map((m) => m.id), go: ctx.go, redraw: ctx.redraw });
      if (extra.hasChildNodes()) digest = false;
      else extra.remove();
    }
  }
}
