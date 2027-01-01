// For tests only. Puts a sample helenite.app under Private Mail and lets it fetch, so the screens have the design's mail in a
// test copy of Helenite, which has no sign-in. It uses the real fetching and store.
import { Plugin } from 'obsidian';
import type PrivateMailPlugin from '../../../src/main';
import { SAMPLES, toMail, YOU } from './mails';
import { sampleRelay } from './relay';
import { fillTables } from './tables';

export default class SeedPlugin extends Plugin {
  private timer = 0;

  async onload(): Promise<void> {
    this.register(() => window.clearInterval(this.timer));
    // The two load in any order, and Private Mail may be switched on later.
    this.timer = window.setInterval(() => void this.seed(), 500);
  }

  private async seed(): Promise<void> {
    const target = (this.app as any).plugins.getPlugin('private-mail') as PrivateMailPlugin | null;
    if (!target?.fetcher) return;
    window.clearInterval(this.timer);
    const { mailbox } = target;
    // Never over real mail: not in a project that has some, and not when another project fetches it.
    if (mailbox.home().state === 'other' || mailbox.store?.list().some((m) => !m.id.startsWith('sample-'))) {
      console.error('private-mail-seed: this project or account has real mail, so nothing was added');
      return;
    }
    mailbox.relay = sampleRelay(SAMPLES.map((s) => toMail(s)), YOU);
    await target.keepMailHere();
    if (mailbox.store) fillTables(mailbox.store);
    console.log(`private-mail-seed: ${mailbox.store?.list().length ?? 0} messages, check ${mailbox.store?.status().state}`);
  }
}
