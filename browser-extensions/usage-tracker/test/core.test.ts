import { describe, expect, it } from 'vitest';
import { parseConfig, parseEvents, type PostEvent } from '@helenite/usage-schema';
import { addTime, allowedPost, allowedTime, creditSecs, domainOfUrl, isRepeatOpen, toFileChunks } from '../src/core';
import { appendText, readConfig, usageDir, writeConfig, type DirHandle } from '../src/writer';

function fakeDir(name = 'Website Usage', files: Record<string, string> = {}, dirs: Record<string, DirHandle> = {}): DirHandle & { files: Record<string, string> } {
  return {
    name,
    files,
    getDirectoryHandle: async (n, o) => (dirs[n] ??= o?.create ? fakeDir(n) : (() => { throw new Error('missing'); })()),
    getFileHandle: async (n, o) => {
      if (!(n in files)) {
        if (!o?.create) throw new Error('missing');
        files[n] = '';
      }
      return {
        getFile: async () => ({ size: files[n].length, text: async () => files[n] }),
        createWritable: async (w) => {
          let pos = w?.keepExistingData ? 0 : (files[n] = '', 0);
          return { seek: async (p) => void (pos = p), write: async (d) => void (files[n] = files[n].slice(0, pos) + d), close: async () => {} };
        },
      };
    },
  };
}

describe('active time', () => {
  it('credits whole seconds and ignores a long gap', () => {
    expect(creditSecs({ domain: 'a.com', ts: 1000 }, 31_000)).toBe(30);
    expect(creditSecs({ domain: 'a.com', ts: 0 }, 600_000)).toBe(0);
    expect(creditSecs(null, 5000)).toBe(0);
  });
  it('reads the domain of web pages only', () => {
    expect(domainOfUrl('https://www.reddit.com/r/a?x=1')).toBe('reddit.com');
    expect(domainOfUrl('chrome://extensions')).toBe('');
    expect(domainOfUrl(undefined)).toBe('');
  });
  it('accumulates by day and domain', () => {
    const acc = addTime(addTime({}, '2026-12-01', 'a.com', 10), '2026-12-01', 'a.com', 5);
    expect(acc).toEqual({ '2026-12-01|a.com': 15 });
  });
});

describe('what the config allows', () => {
  const config = parseConfig(JSON.stringify({ detailSites: ['reddit.com'], neverSites: ['bank.com'] }));
  it('drops never-record sites and everything while paused', () => {
    const acc = { '2026-12-01|bank.com': 9, '2026-12-01|a.com': 3 };
    expect(allowedTime(config, acc)).toEqual({ '2026-12-01|a.com': 3 });
    expect(allowedTime({ ...config, paused: true }, acc)).toEqual({});
  });
  it('lets posts through for detail sites only', () => {
    expect(allowedPost(config, { domain: 'old.reddit.com' })).toBe(true);
    expect(allowedPost(config, { domain: 'a.com' })).toBe(false);
  });
  it('treats a repeated open as one', () => {
    expect(isRepeatOpen({ t3_a: 1000 }, 't3_a', 2000)).toBe(true);
    expect(isRepeatOpen({ t3_a: 1000 }, 't3_a', 1000 + 6 * 60_000)).toBe(false);
  });
});

describe('writing files', () => {
  const post: PostEvent = { t: 'post', ts: 1, day: '2026-12-01', domain: 'reddit.com', path: '/r/a/comments/x', action: 'upvote', id: 't3_x', title: 'Hello' };
  it('builds one chunk per day that the plugin can read back', () => {
    const chunks = toFileChunks({ '2026-12-02|github.com': 60 }, [post], 99);
    expect([...chunks.keys()].sort()).toEqual(['events-2026-12-01.jsonl', 'events-2026-12-02.jsonl']);
    expect(parseEvents(chunks.get('events-2026-12-01.jsonl')!)).toEqual([post]);
    expect(parseEvents(chunks.get('events-2026-12-02.jsonl')!)[0]).toMatchObject({ t: 'time', domain: 'github.com', secs: 60 });
  });
  it('appends without losing earlier lines', async () => {
    const dir = fakeDir();
    await appendText(dir, 'events-2026-12-01.jsonl', 'a\n');
    await appendText(dir, 'events-2026-12-01.jsonl', 'b\n');
    expect(dir.files['events-2026-12-01.jsonl']).toBe('a\nb\n');
  });
  it('round-trips the config', async () => {
    const dir = fakeDir();
    const next = await writeConfig(dir, parseConfig(null));
    expect(next.updated).toBeGreaterThan(0);
    expect((await readConfig(dir)).detailSites).toEqual(['reddit.com']);
  });
  it('uses the picked folder when it is Website Usage, else creates it inside', async () => {
    const usage = fakeDir('Website Usage');
    expect(await usageDir(usage)).toBe(usage);
    const vault = fakeDir('MyVault');
    expect((await usageDir(vault)).name).toBe('Website Usage');
  });
});
