// The inbox screen: search, the list, and what shows when there is no list.
import { ui } from 'helenite';
import { bundleRules } from '../../bundles';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext, ScreenHandle } from '../../screen';
import type { MailStore } from '../../store/db';
import type { Message } from '../../store/types';
import { ADDRESSES_ON } from '../../sync/fetcher';
import { startOfDay } from '../words';
import { groupMail, inInbox } from './groups';
import { drawGroups, type RowsContext } from './rows';
import { inboxState, type Account, type Fix, type State } from './state';

export function setup(_plugin: PrivateMailPlugin): void {}

/** Below this width a bundle names fewer senders. */
const NARROW = 480;

export function drawInbox(el: HTMLElement, ctx: ScreenContext): ScreenHandle {
  const { plugin, inbox } = ctx;
  let account: Account = null;
  let asked = false;
  let stopped = false;
  let timer = 0;

  const bar = el.createDiv({ cls: 'private-mail-bar' });
  const page = el.createDiv({ cls: 'private-mail-column' });
  ui.searchInput(bar, {
    placeholder: 'Search mail',
    value: inbox.query,
    onSearch: (q) => {
      if (inbox.query === q) return;
      inbox.query = q;
      refresh();
      el.scrollTop = 0;
    },
  });
  ui.button(bar, { icon: 'sliders-horizontal', label: 'Filters and addresses', onClick: () => ctx.go({ screen: 'settings' }) });
  ui.button(bar, { icon: 'plus', label: 'New message', variant: 'primary', onClick: () => ctx.go({ screen: 'compose' }) });

  /** Only while no project keeps the mail: nothing else asks helenite.app then. */
  const askAccount = async () => {
    if (asked) return;
    asked = true;
    try {
      const { addresses } = await plugin.mailbox.relay.info();
      account = { addressesOn: addresses.filter((a) => a.on).length };
    } catch (e) {
      account = { problem: String((e as { code?: unknown } | null)?.code ?? 'error') };
    }
    if (!stopped) refresh();
  };

  const FIX: Record<Fix, { text: string; onClick: () => unknown }> = {
    settings: { text: 'Turn on an address', onClick: () => ctx.go({ screen: 'settings' }) },
    keep: { text: 'Keep mail here', onClick: () => plugin.keepMailHere() },
    check: { text: 'Check again', onClick: () => plugin.fetcher.run() },
    'sign-in': { text: 'Open Settings', onClick: () => openPublishing(plugin) },
  };

  const drawState = (parent: HTMLElement, s: State) => {
    const fix = s.fix && FIX[s.fix];
    if (s.kind === 'note') return void ui.callout(parent, { tone: s.tone, text: s.text, action: fix });
    if (s.kind === 'loading') return void ui.loadingState(parent, s.text);
    if (s.kind === 'broken') return void ui.errorState(parent, s.text);
    const box = parent.createDiv({ cls: 'private-mail-empty' });
    ui.emptyState(box, s.text);
    if (fix) ui.button(box, { ...fix, variant: 'primary' });
  };

  /** `mail` is what is in the inbox; a search looks at everything. */
  const drawList = (store: MailStore, mail: Message[], now: number) => {
    const searching = !!inbox.query.trim();
    const shown = searching ? store.search(inbox.query) : mail;
    const commands = store.commands();
    const rows: RowsContext = { ...ctx, store, commands, now, searching, narrow: el.clientWidth < NARROW };
    if (searching && !shown.length) return ui.emptyState(page, `No mail matches “${inbox.query.trim()}”.`);
    return drawGroups(page, rows, groupMail(shown, { now, rules: bundleRules(store), isCommand: (id) => commands.has(id), flat: searching }));
  };

  /** Draws again when the day changes or a snoozed message comes back. */
  const wake = (open: Message[], now: number) => {
    window.clearTimeout(timer);
    const back = open.map((m) => m.snoozedUntil ?? 0).filter((t) => t > now);
    timer = window.setTimeout(() => ctx.redraw(), Math.min(startOfDay(now, 1), ...back) - now + 50);
  };

  function refresh(): void {
    if (stopped) return;
    const { store, error } = plugin.mailbox;
    const now = Date.now();
    const home = plugin.mailbox.home();
    const addresses = store?.meta(ADDRESSES_ON) ?? null;
    const hasMail = !!store?.hasMail();
    const open = store?.list({ spam: false, done: false }) ?? [];
    const mail = open.filter((m) => inInbox(m, now));
    const { note, page: state } = inboxState({
      home, error, account, hasMail, hasInbox: mail.length > 0, now,
      check: store?.status() ?? null,
      addressesOn: addresses === null ? null : Number(addresses),
    });
    if (home.state === 'none' && !hasMail) void askAccount();

    const focused = focusIn(page);
    bar.toggle(!!store && !error);
    page.empty();
    if (note) drawState(page, note);
    if (store && hasMail && inbox.query.trim()) drawList(store, mail, now);
    else if (state) drawState(page, state);
    else if (store) drawList(store, mail, now);
    focused?.();
    wake(open, now);
  }

  refresh();
  const width = ui.watchFormat(el, () => ctx.redraw(), { formats: { narrow: 0, wide: NARROW } });
  return {
    refresh,
    stop: () => {
      stopped = true;
      window.clearTimeout(timer);
      width.stop();
    },
  };
}

/** If the keyboard is on a row, a function that puts it back there after a redraw, or on the row that took its place. */
function focusIn(page: HTMLElement): (() => void) | null {
  const at = page.ownerDocument.activeElement;
  const row = at instanceof page.ownerDocument.defaultView!.HTMLElement && page.contains(at) ? at.closest<HTMLElement>('[data-row]') : null;
  if (!row) return null;
  const rows = () => [...page.querySelectorAll<HTMLElement>('[data-row]')];
  const index = rows().indexOf(row);
  const action = (at as HTMLElement).dataset.action;
  return () => {
    const now = rows();
    const same = now.find((r) => r.dataset.row === row.dataset.row);
    const next = same ?? now[Math.min(index, now.length - 1)];
    const target = (same && action && same.querySelector<HTMLElement>(`[data-action="${action}"]`)) || next;
    target?.focus({ preventScroll: true });
  };
}

function openPublishing(plugin: PrivateMailPlugin): void {
  const { setting } = plugin.app as unknown as { setting?: { open(): void; openTabById(id: string): unknown } };
  setting?.open();
  setting?.openTabById('core-publish');
}
