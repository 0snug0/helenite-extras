// For tests only. Puts a sample helenite.app under Private Mail and lets it fetch, so the screens have the design's mail in a
// test copy of Helenite, which has no sign-in. It uses the real fetching and store.
import { Plugin } from 'obsidian';
import type PrivateMailPlugin from '../../../src/main';
import { SAMPLES, toMail, YOU } from './mails';
import { sampleRelay } from './relay';
import { fillTables } from './tables';

const PROPOSED = {
  rules: [
    { action: 'forward', subject: 'receipt' },
    { action: 'drop', list: true, from: '*@a-very-long-name-for-a-newsletter-sender.promotions.example' },
    { action: 'bundle', bundle: 'Music', from: 'bandcamp' },
  ],
};

const FOUND = `Trattoria Nona: small, open until 23:00, book ahead. https://nona.example/book
Green Table: vegetarian, quiet, a garden at the back. https://greentable.example
Harbour Grill: fish, loud on weekends. https://harbour.example/${'a-long-address-'.repeat(8)}`;
const REPLY = 'Hi Maya,\n\n[Yes, Saturday works / Saturday does not work for me.] I can look for a place near me. What time suits you?';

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
    // A test copy has no model. The steps themselves are in `fillTables`.
    target.runAi = async (job) => {
      const schema = JSON.stringify(job.schema ?? '');
      if (schema.includes('"bundle"')) return { ok: true, value: PROPOSED };
      if (schema.includes('"check_day"')) return { ok: true, value: { steps: [] } };
      if (schema.includes('"picks"')) return { ok: true, value: { picks: [{ number: 2, why: 'reviews a small sampler' }], reason: 'you opened a newsletter on music gear' } };
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return { ok: true, value: job.tools?.includes('WebSearch') ? FOUND : REPLY };
    };
    await target.keepMailHere();
    if (mailbox.store) fillTables(mailbox.store);
    console.log(`private-mail-seed: ${mailbox.store?.list().length ?? 0} messages, check ${mailbox.store?.status().state}`);
  }
}
