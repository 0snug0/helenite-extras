// The digest under a Newsletters bundle.
import type { NewslettersContext } from '../../screen';
import type { MailStore } from '../../store/db';
import { oneLine, senderName } from '../../ui/words';
import { digests } from './table';

export interface DigestView {
  store: MailStore | null;
  aiOn: boolean;
  /** Whether the user ever opened, pinned or marked a newsletter done. */
  hasHistory(): boolean;
}

export function drawDigest(el: HTMLElement, { store, aiOn, hasHistory }: DigestView, { ids }: NewslettersContext): void {
  if (!store || !aiOn) return;
  const here = new Set(ids);
  const digest = digests(store).find((d) => d.covers.some((id) => here.has(id)));
  if (!digest) {
    if (!hasHistory()) write(el, (p) => p.appendText('Nothing to go on yet.'), 'Your agent picks from what you open, pin and mark done.');
    return;
  }
  // One that is done or pinned since is not in this bundle any more.
  const picks = digest.picks.filter((p) => here.has(p.id));
  if (digest.picks.length && !picks.length) return;
  const skipped = digest.covers.length - digest.picks.length;
  const count = !skipped ? '' : !digest.picks.length ? `${skipped} skipped.` : `${skipped} ${skipped === 1 ? 'other' : 'others'} skipped.`;
  write(
    el,
    (p) => {
      p.appendText(picks.length ? 'Picked for you: ' : 'Nothing picked for you.');
      picks.forEach(({ id, why }, i) => {
        p.createEl('b', { text: oneLine(senderName(store.get(id)!), 80) });
        p.appendText(` ${why}.${i < picks.length - 1 ? ' ' : ''}`);
      });
    },
    [digest.reason && `Because ${digest.reason}.`, count].filter(Boolean).join(' '),
  );
}

function write(el: HTMLElement, first: (p: HTMLElement) => void, second: string): void {
  const box = el.createDiv({ cls: 'private-mail-digest' });
  first(box.createDiv());
  if (second) box.createDiv({ cls: 'private-mail-hint', text: second });
}
