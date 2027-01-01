// The message screen: who wrote, the message itself in a frame of its own, its files, then the sections of other parts.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext, ScreenHandle } from '../../screen';
import { forwardId, replyId } from '../../send/drafts';
import type { MailStore } from '../../store/db';
import type { Message } from '../../store/types';
import { letterOf } from '../inbox/rows';
import { marksFor, under } from '../marks';
import { senderName, subjectOf } from '../words';
import { drawAttachments } from './attachments';
import { readContent, type Content } from './content';
import { drawFrame, frameDocument, type Theme } from './frame';

export function setup(_plugin: PrivateMailPlugin): void {}

export function drawMessage(el: HTMLElement, ctx: ScreenContext): ScreenHandle {
  const { plugin } = ctx;
  const { store } = plugin.mailbox;
  const id = ctx.route.id ?? '';
  const first = store?.get(id);
  if (!store || !first) {
    ui.emptyState(el, 'This message is not in this project.');
    return { refresh: () => {} };
  }
  let stopped = false;
  const column = el.createDiv({ cls: 'private-mail-column private-mail-message' });
  const head = column.createDiv({ cls: 'private-mail-head' });
  const body = column.createDiv({ cls: 'private-mail-body' });
  const sections = column.createDiv({ cls: 'private-mail-sections' });

  // The body stays as it is: drawing its frame again would load the message anew and lose the place in it.
  const refresh = () => {
    const m = store.get(id);
    if (stopped || !m) return;
    drawHead(head, ctx, store, m);
    sections.empty();
    ctx.slots.message.draw(sections, { id, go: ctx.go, redraw: ctx.redraw });
    sections.toggle(sections.hasChildNodes());
  };
  refresh();

  const wait = ui.loadingState(body);
  void (async () => {
    let content: Content;
    try {
      content = await readContent(store.raw(id) ?? new Uint8Array(), first.unreadable);
    } catch (e) {
      console.error('private-mail: a message could not be read', e);
      content = await readContent(store.raw(id) ?? new Uint8Array(), true);
    }
    if (stopped) return;
    wait.remove();
    drawBody(body, plugin, first, content);
  })();
  if (first.openedAt === null) store.setOpened([id]);

  return { refresh, stop: () => void (stopped = true) };
}

function drawHead(el: HTMLElement, ctx: ScreenContext, store: MailStore, m: Message): void {
  const focused = el.contains(el.ownerDocument.activeElement) ? (el.ownerDocument.activeElement as HTMLElement).dataset.action : undefined;
  el.empty();
  const { el: title, actions } = ui.sectionHeading(el, { title: subjectOf(m), level: 2 });
  title.addClass('private-mail-subject');
  for (const mark of marksFor(store, [m], () => ctx.go({ screen: 'inbox' }))) {
    const button = ui.button(actions, {
      icon: mark.icon, label: mark.label, variant: 'icon', pressed: mark.pressed || undefined,
      onClick: () => mark.run(under(button.el), button.el.ownerDocument),
    });
    button.el.dataset.action = mark.id;
    if (mark.id === focused) button.el.focus({ preventScroll: true });
  }
  const from = el.createDiv({ cls: 'private-mail-from' });
  const name = senderName(m);
  from.createSpan({ cls: 'private-mail-face is-person', text: letterOf(name), attr: { 'aria-hidden': 'true' } });
  const lines = from.createDiv({ cls: 'private-mail-from-lines' });
  const who = lines.createDiv({ cls: 'private-mail-from-who' });
  who.createSpan({ cls: 'private-mail-from-name', text: name });
  const address = m.from[0]?.address;
  if (address && address !== name) who.createSpan({ cls: 'private-mail-from-address', text: address });
  const at = new Date(m.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  lines.createDiv({ cls: 'private-mail-from-to', text: `${at} · to ${m.sentTo}` });
  // In the sender's row: with five buttons beside it, a long subject has no room in a narrow pane.
  for (const [action, icon, label, id] of [['reply', 'reply', 'Reply', replyId(m.id)], ['forward', 'forward', 'Forward', forwardId(m.id)]] as const) {
    const button = ui.button(from, { icon, label, variant: 'icon', onClick: () => ctx.go({ screen: 'compose', id }) });
    button.el.dataset.action = action;
    if (action === focused) button.el.focus({ preventScroll: true });
  }
}

function themeOf(el: HTMLElement): Theme {
  const style = el.ownerDocument.defaultView!.getComputedStyle(el);
  const color = (name: string) => style.getPropertyValue(name).trim();
  return {
    dark: el.ownerDocument.body.hasClass('theme-dark'),
    text: style.color,
    background: color('--background-primary'),
    link: color('--text-accent'),
    font: style.fontFamily,
    size: style.fontSize,
  };
}

function drawBody(el: HTMLElement, plugin: PrivateMailPlugin, m: Message, content: Content): void {
  let used = new Set<string>();
  if (content.html) {
    const note = el.createDiv({ cls: 'private-mail-note' });
    const place = el.createDiv({ cls: 'private-mail-paper' });
    const show = (pictures: boolean) => {
      const made = frameDocument({ html: content.html, pictures, inline: content.inline, theme: themeOf(place) });
      place.empty();
      drawFrame(place, made.srcdoc);
      note.empty();
      note.toggle(made.remote && !pictures);
      if (made.remote && !pictures) {
        ui.callout(note, {
          text: 'Pictures from the internet are not loaded: they can tell the sender that you read this.',
          action: { icon: 'image-down', label: 'Load the pictures of this message', variant: 'icon', onClick: () => show(true) },
        });
      }
      return made.used;
    };
    used = show(false);
  } else if (m.unreadable) ui.emptyState(el, 'This message cannot be read. It is kept as it came: save it to open it in another mail app.');
  else if (m.text) drawText(el, m.text);
  else ui.emptyState(el, 'This message has no text.');
  drawAttachments(el, plugin.app, content.files.filter((f) => !f.contentId || !used.has(f.contentId)));
}

/** Plain text as text, with its web addresses as links. */
function drawText(el: HTMLElement, text: string): void {
  const box = el.createDiv({ cls: 'private-mail-text' });
  for (const [i, part] of text.split(/(https?:\/\/[^\s<>"“”]*[^\s<>"“”.,:;!?'’)\]])/gi).entries()) {
    if (i % 2) box.createEl('a', { text: part, href: part, attr: { target: '_blank', rel: 'noopener noreferrer' } });
    else if (part) box.appendText(part);
  }
}
