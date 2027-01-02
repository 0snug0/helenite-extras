// A project with two messages, and fakes of Resend and Gmail that note what they were given.
import { Outbox } from '../src/send/outbox';
import type { ResendAnswer, ResendMail } from '../src/send/resend';
import type { SendSettings } from '../src/store/settings';
import { Fetcher } from '../src/sync/fetcher';
import { eml, FakeRelay, folder, project } from './helpers';

export type SendSetup = Awaited<ReturnType<typeof sendSetup>>;

export async function sendSetup(send: Partial<SendSettings> = {}) {
  const fake = new FakeRelay();
  fake.put('maya', eml(['From: Maya <maya@example.com>', 'To: shop.lugo@helenite.app', 'Message-ID: <maya@example.com>', 'References: <first@example.com>', 'Subject: Dinner on Saturday?'], 'Are you free?'), { to: 'shop.lugo@helenite.app' });
  fake.put('shop', eml(['From: no-reply@shop.example', 'Reply-To: Help <help@shop.example>', 'Message-ID: <shop@shop.example>', 'Subject: Order']));
  const mailbox = project(folder(), 'a', fake.relay);
  mailbox.claim();
  await new Fetcher(mailbox).run();
  const settings: SendSettings = { via: 'none', resendFrom: '', account: '', ...send };
  const s = {
    fake, mailbox, settings, store: mailbox.store!,
    sent: [] as ResendMail[], keys: [] as string[], drafts: [] as unknown[], opened: [] as string[],
    accounts: [{ id: 'r1' }],
    answer: (): ResendAnswer => ({ status: 200, text: '{"id":"1"}' }),
    gmailError: null as Error | null,
  };
  const outbox = new Outbox({
    store: () => mailbox.store,
    settings: () => settings,
    relay: () => mailbox.relay,
    gmail: () => ({
      accounts: async () => [],
      createDraft: async (d) => {
        if (s.gmailError) throw s.gmailError;
        return { webUrl: `https://mail.google.com/mail/#drafts/${s.drafts.push(d)}`, account: 'Mine' };
      },
    }),
    resendAccounts: async () => s.accounts,
    resend: async (_account, { once, mail }) => {
      s.keys.push(once);
      const answer = s.answer();
      if (answer.status === 200) s.sent.push(mail);
      return answer;
    },
    open: (url) => void s.opened.push(url),
  });
  return Object.assign(s, { outbox });
}
