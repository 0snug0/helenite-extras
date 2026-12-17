import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, LEARN, serializeProfile, type Profile } from '@helenite/usage-schema';
import { getLearn, modeFor, onItem, onSample, startLearning, syncLearning } from '../src/learn-bg';
import type { DirHandle } from '../src/writer';

/** An in-memory vault folder with the slice of the directory handle the writer uses. */
function fakeDir(files: Record<string, string>, prefix = ''): DirHandle {
  return {
    name: 'Website Usage',
    getDirectoryHandle: async (n: string) => fakeDir(files, `${prefix}${n}/`),
    getFileHandle: async (n: string, o?: { create?: boolean }) => {
      const path = prefix + n;
      if (!(path in files) && !o?.create) throw new Error('missing');
      return { getFile: async () => ({ size: 0, text: async () => files[path] }), createWritable: async () => ({ seek: async () => {}, write: async (d: string) => void (files[path] = d), close: async () => {} }) };
    },
    removeEntry: async (n: string) => void delete files[prefix + n],
    values: async function* () {
      for (const k of Object.keys(files)) if (k.startsWith(prefix) && !k.slice(prefix.length).includes('/')) yield { kind: 'file', name: k.slice(prefix.length) };
    },
  } as unknown as DirHandle;
}

beforeEach(() => {
  const store: Record<string, unknown> = {};
  (globalThis as any).chrome = {
    storage: { local: { get: async (keys: string[]) => Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]])), set: async (p: object) => void Object.assign(store, p) } },
    scripting: { registerContentScripts: async () => {}, unregisterContentScripts: async () => {} },
    permissions: { contains: async () => true },
  };
});

describe('learning in the service worker', () => {
  it('samples, hands over at 100, then records with the active profile', async () => {
    const files: Record<string, string> = {};
    const dir = fakeDir(files);
    const config = { ...DEFAULT_CONFIG, learnSites: ['news.example.com'] };
    await startLearning('news.example.com', 1);
    for (let i = 0; i < 40; i++) await onSample('news.example.com', { k: 'page', p: '/a/:id', f: { title: `Story ${i}` } });
    await onSample('news.example.com', { k: 'page', p: '/a/:id', f: { title: 'me@x.com' } });
    await syncLearning(dir, config, 5);
    expect(JSON.parse(files['learning/news.example.com.progress.json'])).toMatchObject({ count: 40, target: 100 });
    expect(files['learning/news.example.com.samples.json']).toBeUndefined();
    for (let i = 40; i < 120; i++) await onSample('news.example.com', { k: 'click', p: '/a/:id', label: 'Like', tag: 'button' });
    await syncLearning(dir, config, 6);
    expect(JSON.parse(files['learning/news.example.com.samples.json']).samples).toHaveLength(LEARN.samples);
    expect((await getLearn()).learn['news.example.com']).toBeUndefined();
    // Handed over and unscored: it must not restart.
    await syncLearning(dir, config, 7);
    expect((await getLearn()).learn['news.example.com']).toBeUndefined();

    const profile: Profile = { v: 1, domain: 'news.example.com', status: 'active', samples: 100, created: 1, fields: [{ key: 'title', name: 'Page title', source: 'Page title', kind: 'field', coverage: 1, enabled: true }, { key: 'h1', name: 'Headline', source: 'h1', kind: 'field', coverage: 1, enabled: false }], dropped: [] };
    files['profiles/news.example.com.json'] = serializeProfile(profile);
    await syncLearning(dir, { ...config, learnSites: [] }, 8);
    const s = await getLearn();
    expect(modeFor(s, DEFAULT_CONFIG, 'news.example.com')).toEqual({ mode: 'recording', keys: ['title'] });
    await onItem('news.example.com', '/a/:id', { title: 'Hello', h1: 'Off', author: 'x' }, Date.now());
    await onItem('news.example.com', '/a/:id', { title: 'a@b.com' }, Date.now());
    expect((await getLearn()).items.map((i) => i.fields)).toEqual([{ title: 'Hello' }]);
  });

  it('drops a site taken off the learn list', async () => {
    const files: Record<string, string> = {};
    await startLearning('a.com', 1);
    await syncLearning(fakeDir(files), DEFAULT_CONFIG, 2);
    expect((await getLearn()).learn['a.com']).toBeUndefined();
  });
});
