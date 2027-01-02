import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mailbox } from '../src/store/mailbox';
import { Fetcher } from '../src/sync/fetcher';
import { eml, fail, FakeRelay, folder, project } from './helpers';

let root: string;
let fake: FakeRelay;
let box: Mailbox;
let fetcher: Fetcher;
const open: Mailbox[] = [];
const at = (name: string) => {
  const b = project(root, name, fake.relay);
  open.push(b);
  return b;
};

beforeEach(() => {
  root = folder();
  fake = new FakeRelay();
  box = at('home-project');
  box.claim();
  fetcher = new Fetcher(box);
});
afterEach(() => open.splice(0).forEach((b) => b.close()));

describe('fetching', () => {
  it('saves a message before it says so, and a restart still has it', async () => {
    fake.put('a');
    fake.before = (call) => {
      if (call !== 'kept') return;
      // Another connection sees it: it is committed, not only in this one.
      const other = at('home-project');
      expect(other.store!.get('a')?.subject).toBe('a');
    };
    await fetcher.run();
    expect(fake.calls).toEqual(['waiting', 'read', 'kept', 'info']);
    expect(fake.mails).toEqual([]);
    box.close();
    const again = at('home-project');
    expect(again.store!.list().map((m) => m.id)).toEqual(['a']);
    expect(again.store!.status()).toMatchObject({ state: 'ok', checkedAt: expect.any(Number) });
  });

  it('never calls kept for a message that could not be saved, and still takes the others', async () => {
    fake.put('a');
    fake.put('b');
    const kept: unknown[] = [];
    fake.before = (call, arg) => void (call === 'kept' && kept.push(arg));
    const add = box.store!.add.bind(box.store);
    vi.spyOn(box.store!, 'add').mockImplementation((mail, ...rest) => {
      if (mail.id === 'a') throw new Error('disk full');
      return add(mail, ...rest);
    });
    await fetcher.run();
    expect(kept).toEqual([['b']]);
    expect(fake.mails.map((m) => m.mail.id)).toEqual(['a']);
    expect(box.store!.status()).toMatchObject({ state: 'error', message: 'disk full', checkedAt: null });
  });

  it('keeps one message when the same id comes twice, and says kept again', async () => {
    fake.put('a');
    fake.before = (call) => {
      if (call === 'kept') throw fail('offline');
    };
    await fetcher.run();
    expect(box.store!.status().state).toBe('offline');
    box.store!.setPinned(['a'], true);
    fake.before = () => {};
    fake.calls = [];
    await fetcher.run();
    expect(fake.calls).toEqual(['waiting', 'kept', 'info']);
    expect(box.store!.list()).toMatchObject([{ id: 'a', pinned: true }]);
    expect(fake.mails).toEqual([]);
  });

  it('fetches nothing in a project that is not the home project, or when there is none', async () => {
    fake.put('a');
    const other = at('other');
    await new Fetcher(other).run();
    expect(fake.calls).toEqual([]);
    expect(other.home()).toMatchObject({ state: 'other', name: 'home-project' });
    expect(other.store).toBeNull();

    other.claim();
    await fetcher.run();
    expect(fake.calls).toEqual([]);
    await new Fetcher(other).run();
    expect(other.store!.has('a')).toBe(true);

    root = folder();
    const lone = at('lone');
    fake.calls = [];
    await new Fetcher(lone).run();
    expect(lone.home()).toEqual({ state: 'none' });
    expect(fake.calls).toEqual([]);
  });

  it('runs one at a time, and once more for mail that came meanwhile', async () => {
    fake.put('a');
    let runs: Promise<unknown> | undefined;
    fake.before = (call) => {
      if (call !== 'read' || runs) return;
      fake.put('b');
      runs = Promise.all([fetcher.run(), fetcher.run()]);
    };
    await fetcher.run();
    await runs;
    expect(fake.calls.filter((c) => c === 'waiting')).toHaveLength(2);
    expect(box.store!.list().map((m) => m.id).sort()).toEqual(['a', 'b']);
  });

  it('tells helenite.app 100 at a time', async () => {
    for (let i = 0; i < 205; i++) fake.put(`m${i}`);
    const sizes: number[] = [];
    fake.before = (call, arg) => void (call === 'kept' && sizes.push((arg as string[]).length));
    await fetcher.run();
    expect(sizes).toEqual([100, 100, 5]);
  });

  it('skips a message another window took', async () => {
    fake.put('a');
    fake.put('b');
    fake.before = (call, id) => {
      if (call === 'read' && id === 'a') throw fail('not-found');
    };
    await fetcher.run();
    expect(box.store!.list().map((m) => m.id)).toEqual(['b']);
    expect(box.store!.status().state).toBe('ok');
  });

  it('keeps why the last check failed, and when one last worked', async () => {
    await fetcher.run();
    const { checkedAt } = box.store!.status();
    for (const code of ['signed-out', 'offline'] as const) {
      fake.before = () => {
        throw fail(code);
      };
      await fetcher.run();
      expect(box.store!.status()).toEqual({ state: code, message: `failed: ${code}`, checkedAt });
    }
    fake.before = () => {};
    fake.blocked = true;
    fake.put('a');
    await fetcher.run();
    expect(box.store!.status()).toMatchObject({ state: 'blocked', checkedAt });
    expect(box.store!.has('a')).toBe(true);
    fake.blocked = false;
    await fetcher.run();
    expect(box.store!.status().state).toBe('ok');
  });

  it('saves and tells nothing once it is stopped', async () => {
    fake.put('a');
    fake.before = (call) => {
      if (call !== 'read') return;
      fetcher.stop();
      box.close();
    };
    await fetcher.run();
    expect(fake.calls).toEqual(['waiting', 'read']);
    expect(at('home-project').store!.list()).toEqual([]);
  });

  it('keeps a message it cannot read, raw', async () => {
    const raw = eml(['From: a@example.com', `X-Big: ${'x'.repeat(3 * 1024 * 1024)}`]);
    fake.put('a', raw);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await fetcher.run();
    expect(box.store!.get('a')).toMatchObject({ subject: '(unreadable message)', unreadable: true });
    expect(Buffer.compare(box.store!.raw('a')!, raw)).toBe(0);
    expect(fake.mails).toEqual([]);
  });
});
