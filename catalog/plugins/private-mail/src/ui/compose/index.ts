// Writing a message, a reply or a forward. What is typed is saved as a draft, also while sending is not set up.
import { ui, type ButtonOptions } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext, ScreenHandle } from '../../screen';
import { freshDraft, NEW, removeDraft, sameText, savedDraft, saveDraft, type Draft } from '../../send/drafts';
import { missing, type Sent } from '../../send/outbox';
import { recipients } from '../../send/text';
import type { MailStore } from '../../store/db';
import { readContent } from '../message/content';
import { dayAndTime } from '../words';

export function setup(_plugin: PrivateMailPlugin): void {}

/** Typing waits this long before it is saved. */
const SAVE_AFTER = 500;

const SET_UP = 'To write to other people, connect your Gmail or add a Resend key.';

export function drawCompose(el: HTMLElement, ctx: ScreenContext): ScreenHandle {
  const { store } = ctx.plugin.mailbox;
  const id = ctx.route.id ?? NEW;
  let stopped = false;
  let form: ScreenHandle | null = null;
  if (!store) {
    ui.emptyState(el, 'This project keeps no mail, so a message cannot be written here.');
    return { refresh: () => {} };
  }
  const page = el.createDiv({ cls: 'private-mail-column private-mail-compose' });
  const saved = savedDraft(store, id);
  if (saved && saved.state !== 'draft') drawOut(page, ctx, store, saved);
  else {
    // A reply reads the message it answers first.
    void freshDraft(store, id).then((fresh) => {
      if (stopped) return;
      const draft = savedDraft(store, id) ?? fresh;
      if (draft) form = drawForm(page, ctx, store, draft, fresh);
      else ui.emptyState(page, 'This draft is gone.');
    });
  }
  return {
    refresh: () => form?.refresh(),
    stop: () => {
      stopped = true;
      form?.stop?.();
    },
  };
}

/** `fresh` is the message with nothing typed: what equals it is not kept. */
function drawForm(page: HTMLElement, ctx: ScreenContext, store: MailStore, first: Draft, fresh: Draft | null): ScreenHandle {
  const { plugin } = ctx;
  const { outbox } = plugin;
  let draft = first;
  let stopped = false;
  let gone = false;
  let timer = 0;
  let saveProblem = '';

  const save = () => {
    window.clearTimeout(timer);
    timer = 0;
    // While it goes out, and after it did, the draft is the outbox's.
    if (gone || outbox.sending.has(draft.id)) return;
    try {
      const kept = savedDraft(store, draft.id);
      if (fresh && sameText(draft, fresh)) kept && removeDraft(store, draft.id);
      else if (!kept || !sameText(draft, kept)) saveDraft(store, draft);
      saveProblem = '';
    } catch (e) {
      console.error('private-mail: a draft could not be saved', e);
      saveProblem = `This draft could not be saved: ${e instanceof Error ? e.message : String(e)}`;
    }
  };
  const typed = (change: Partial<Draft>) => {
    draft = { ...draft, ...change };
    window.clearTimeout(timer);
    timer = window.setTimeout(() => (save(), refresh()), SAVE_AFTER);
  };

  const toField = ui.field(page, { label: 'To', fill: true });
  const to = ui.textInput(toField.control, { value: draft.to, onInput: (v) => (toField.setError(null), typed({ to: v })) });
  const subjectField = ui.field(page, { label: 'Subject', fill: true });
  const subject = ui.textInput(subjectField.control, { value: draft.subject, onInput: (v) => (subjectField.setError(null), typed({ subject: v })) });
  const textField = ui.field(page, { label: 'Message', fill: true });
  textField.el.addClass('is-message');
  const text = ui.textInput(textField.control, { value: draft.text, multiline: true, rows: 12, onInput: (v) => (textField.setError(null), typed({ text: v })) });
  for (const box of [to, subject, text]) box.addEventListener('blur', () => timer && save());

  const files = page.createDiv({ cls: 'private-mail-compose-notes' });
  const notes = page.createDiv({ cls: 'private-mail-compose-notes' });
  const foot = page.createDiv({ cls: 'private-mail-foot' });
  const discard = ui.button(foot, { icon: 'trash-2', label: 'Discard this draft', variant: 'icon', onClick: () => throwAway() });
  const main = ui.button(foot, { text: ' ', variant: 'primary', onClick: () => press() });

  const leave = () => ctx.go(draft.sourceId ? { screen: 'message', id: draft.sourceId } : { screen: 'inbox' });

  const throwAway = () => {
    save();
    const kept = savedDraft(store, draft.id);
    gone = true;
    removeDraft(store, draft.id);
    outbox.problems.delete(draft.id);
    leave();
    if (kept) ui.notice('Draft discarded', { action: { text: 'Undo', onClick: () => saveDraft(store, kept) } });
  };

  const settled = (sent: Sent) => {
    if ('out' in sent) gone = true;
    if (stopped) return;
    if ('problem' in sent) return refresh();
    if (sent.out.state === 'gmail') ctx.go({ screen: 'compose', id: sent.out.id });
    else leave();
  };

  const press = async () => {
    if (plugin.mailSettings.send.via === 'none') {
      save();
      return ctx.go({ screen: 'settings' });
    }
    const wrong = missing(draft);
    toField.setError(wrong.to ?? null);
    subjectField.setError(wrong.subject ?? null);
    textField.setError(wrong.text ?? null);
    const box = wrong.to ? to : wrong.subject ? subject : wrong.text ? text : null;
    if (box) return box.focus();
    save();
    const going = outbox.send(draft);
    refresh();
    const sent = await going;
    if ('out' in sent && sent.out.state === 'sent') ui.notice(`Sent to ${recipients(sent.out.to).addresses.join(', ')}`, { kind: 'success' });
    // The screen shows a problem itself, unless the user went elsewhere.
    if ('problem' in sent && stopped) {
      const { id } = draft;
      ui.notice(`Not sent: ${sent.problem.text}`, { kind: 'error', action: { text: 'Open the draft', onClick: () => void plugin.openView({ screen: 'compose', id }) } });
    }
    settled(sent);
  };

  let shown = '';
  function refresh(): void {
    if (stopped || gone) return;
    const { via } = plugin.mailSettings.send;
    const busy = outbox.sending.has(draft.id);
    main.setText(via === 'none' ? 'Set up sending' : via === 'gmail' ? 'Open in Gmail' : 'Send');
    main.setBusy(busy);
    discard.setDisabled(busy);
    for (const box of [to, subject, text]) box.disabled = busy;
    discard.el.toggle(!!savedDraft(store, draft.id));

    const problem = via === 'none' ? undefined : outbox.problems.get(draft.id);
    const key = JSON.stringify([via, problem, saveProblem]);
    if (key === shown) return;
    shown = key;
    notes.empty();
    if (via === 'none') ui.callout(notes, { text: SET_UP });
    const action: ButtonOptions | undefined = problem?.settings ? { text: 'Open settings', onClick: () => ctx.go({ screen: 'settings' }) } : undefined;
    if (problem) ui.callout(notes, { tone: 'danger', live: true, text: problem.text, action });
    if (saveProblem) ui.callout(notes, { tone: 'danger', live: true, text: saveProblem });
  }

  refresh();
  // It was sent from here before, and the user came back while it still goes out.
  void outbox.sending.get(draft.id)?.then(settled);
  const box = draft.kind === 'reply' && draft.to ? text : to;
  box.focus({ preventScroll: true });
  text.setSelectionRange(0, 0);
  if (draft.kind === 'forward') void sayFiles(files, store, draft.sourceId!);

  return {
    refresh,
    stop: () => {
      if (timer) save();
      window.clearTimeout(timer);
      stopped = true;
    },
  };
}

/** Attachments do not go along, so a forward says so. */
async function sayFiles(el: HTMLElement, store: MailStore, messageId: string): Promise<void> {
  const raw = store.raw(messageId);
  const content = raw && (await readContent(raw, false).catch(() => null));
  const n = content ? content.files.length : 0;
  if (n) ui.callout(el, { tone: 'warning', text: n === 1 ? 'The file of this message is not forwarded.' : `The ${n} files of this message are not forwarded.` });
}

/** One that went out: to read, and to open in Gmail. */
function drawOut(page: HTMLElement, ctx: ScreenContext, store: MailStore, d: Draft): void {
  const { outbox } = ctx.plugin;
  const when = dayAndTime(d.updatedAt, Date.now());
  ui.callout(page, d.state === 'gmail'
    ? { text: `This is a draft in your Gmail since ${when}. It goes out when you press Send there.` }
    : { tone: 'success', text: `Sent ${when}.` });
  ui.keyValue(page, [{ key: 'To', value: recipients(d.to).addresses.join(', ') }, { key: 'Subject', value: d.subject }]);
  page.createDiv({ cls: 'private-mail-text', text: d.text });
  if (d.state !== 'gmail') return;
  const foot = page.createDiv({ cls: 'private-mail-foot' });
  ui.button(foot, {
    icon: 'trash-2', label: 'Remove it here. The draft in Gmail stays.', variant: 'icon',
    onClick: () => {
      removeDraft(store, d.id);
      ctx.go(d.sourceId ? { screen: 'message', id: d.sourceId } : { screen: 'inbox' });
    },
  });
  ui.button(foot, { text: 'Open in Gmail', variant: 'primary', onClick: () => outbox.openInGmail(d) });
}
