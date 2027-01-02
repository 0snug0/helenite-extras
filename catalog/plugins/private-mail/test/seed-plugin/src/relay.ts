// A helenite.app that lives in memory: it hands over the samples and answers the calls the screens make.
import type { Relay, Waiting } from '../../../src/store/types';

type Info = Awaited<ReturnType<Relay['info']>>;

export function sampleRelay(mails: { mail: Waiting; raw: Uint8Array }[], you: string): Relay {
  let waiting = [...mails];
  const sent: string[] = [];
  const address = (alias: string | null) => `${alias ? `${alias}.` : ''}lugo@helenite.app`;
  const info: Info = {
    addresses: [
      { alias: null, address: address(null), on: true },
      { alias: 'shop', address: address('shop'), on: true },
      { alias: 'news', address: address('news'), on: false },
    ],
    waiting: 0,
    bytes: 0,
    rules: [{ to: 'shop', then: 'forward' }, { from: '*@promo.example', then: 'spam' }],
    forward: { address: you, verified: true },
    limits: { aliases: 10, messageBytes: 25 << 20, waiting: 1000, waitingBytes: 250 << 20, perDay: 500, days: 30, sentPerDay: 50 },
    send: { to: you, left: 50 },
    blocked: false,
  };
  const now = (): Info => structuredClone({ ...info, waiting: waiting.length, bytes: waiting.reduce((n, m) => n + m.mail.size, 0), send: { to: you, left: 50 - sent.length } });
  return {
    info: async () => now(),
    setAddress: async (alias, on) => {
      if (alias === 'abuse') throw Object.assign(new Error('That name is reserved.'), { code: 'reserved' });
      if (alias && !/^[a-z0-9-]+$/.test(alias)) throw Object.assign(new Error('Use letters, digits and dashes.'), { code: 'bad-alias' });
      const found = info.addresses.find((a) => a.alias === alias);
      if (found) found.on = on;
      else info.addresses.push({ alias, address: address(alias), on });
      return now();
    },
    removeAddress: async (alias) => ((info.addresses = info.addresses.filter((a) => a.alias !== alias)), now()),
    setRules: async (rules) => ((info.rules = rules), now()),
    // The second time it is asked, the link was opened.
    setForward: async (to) => ((info.forward = to ? { address: to, verified: info.forward !== null } : null), now()),
    waiting: async () => waiting.map((m) => m.mail),
    read: async (id) => {
      const found = waiting.find((m) => m.mail.id === id);
      if (!found) throw Object.assign(new Error('That message is gone.'), { code: 'not-found' });
      return found.raw;
    },
    kept: async (ids) => {
      const before = waiting.length;
      waiting = waiting.filter((m) => !ids.includes(m.mail.id));
      return before - waiting.length;
    },
    send: async () => {
      sent.push(`<sent-${sent.length + 1}@helenite.app>`);
      return { messageId: sent.at(-1)!, to: you, left: 50 - sent.length };
    },
    onArrive: () => () => {},
  };
}
