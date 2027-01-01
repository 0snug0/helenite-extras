// A fake helenite.app and a throwaway project.
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Mailbox } from '../src/store/mailbox';
import type { Relay, Waiting } from '../src/store/types';

export const AUTH: Waiting['auth'] = { spf: 'pass', dmarc: 'pass', dkim: [{ result: 'pass', domain: 'example.com' }] };
export const bytes = (s: string) => new TextEncoder().encode(s);
export const eml = (headers: string[], body = 'Hello') => bytes(`${headers.join('\r\n')}\r\n\r\n${body}\r\n`);
export const fail = (code: string) => Object.assign(new Error(`failed: ${code}`), { code });

export class FakeRelay {
  mails: { mail: Waiting; raw: Uint8Array }[] = [];
  calls: string[] = [];
  blocked = false;
  addresses = [{ alias: null, address: 'lugo@helenite.app', on: true }];
  /** Runs before a call answers; throw to make it fail. */
  before: (call: string, arg?: unknown) => void | Promise<void> = () => {};

  put(id: string, raw = eml([`From: Maya <maya@example.com>`, `Message-ID: <${id}@example.com>`, `Subject: ${id}`]), more: Partial<Waiting> = {}): void {
    this.mails.push({ raw, mail: { id, to: 'lugo@helenite.app', from: 'bounce@example.com', at: 1000 + this.mails.length, size: raw.length, auth: AUTH, ...more } });
  }

  private async call(name: string, arg?: unknown): Promise<void> {
    this.calls.push(name);
    await this.before(name, arg);
  }

  relay = {
    waiting: async () => (await this.call('waiting'), this.mails.map((m) => m.mail)),
    read: async (id: string) => {
      await this.call('read', id);
      const found = this.mails.find((m) => m.mail.id === id);
      if (!found) throw fail('not-found');
      return found.raw;
    },
    kept: async (ids: string[]) => {
      await this.call('kept', ids);
      if (ids.length > 100) throw fail('bad-request');
      const before = this.mails.length;
      this.mails = this.mails.filter((m) => !ids.includes(m.mail.id));
      return before - this.mails.length;
    },
    info: async () => (await this.call('info'), { blocked: this.blocked, waiting: this.mails.length, addresses: this.addresses }),
  } as unknown as Relay;
}

export const folder = () => mkdtempSync(join(tmpdir(), 'private-mail-'));

/** A project folder `name` in `root`, whose `.helenite` home is `root/home`. */
export function project(root: string, name: string, relay: Relay): Mailbox {
  const base = join(root, name);
  mkdirSync(join(base, '.helenite'), { recursive: true });
  return new Mailbox({ userRoot: join(root, 'home'), base, configDir: '.helenite' }, relay);
}
