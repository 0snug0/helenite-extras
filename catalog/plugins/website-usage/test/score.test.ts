import { describe, expect, it } from 'vitest';
import { looksSecret, type Sample } from '@helenite/usage-schema';
import { scoreSamples } from '../src/learn/score';
import { ProfileStore } from '../src/learn/profile';
import { DEFAULT_CONFIG } from '@helenite/usage-schema';
import type { FileAdapter } from '../src/store';

const HEAD = ['Senate passes budget bill', 'Storm hits the coast', 'City opens new library', 'Markets rally on rate news', 'Local team wins final'];
const page = (i: number, extra: Record<string, string> = {}): Sample => ({
  k: 'page',
  p: '/politics/:slug',
  f: { title: `${HEAD[i % 5]} ${i}`, h1: `${HEAD[i % 5]} v${i}`, author: ['Jane Doe', 'John Roe', 'Ana Li'][i % 3], banner: 'We use cookies to improve your experience', adid: `ad${100000 + i * 7919}x`, session: `s${i}Zk29Qp7Lm3Xv8Rt1Yw4Nb6`, ...extra },
});
const samples: Sample[] = [...Array.from({ length: 80 }, (_, i) => page(i)), ...Array.from({ length: 20 }, (_, i) => ({ k: 'click', p: '/politics/:slug', label: i % 2 ? 'Like' : 'Accept all cookies', tag: 'button' }) as Sample), { k: 'click', p: '/x', label: 'Share', tag: 'a' }];

describe('scoreSamples', () => {
  const p = scoreSamples('news.example.com', samples, 5);
  const kept = p.fields.map((f) => f.key);
  const drop = Object.fromEntries(p.dropped.map((d) => [d.key, d.reason]));
  it('keeps title, headline, byline and Like', () => {
    expect(kept).toEqual(expect.arrayContaining(['title', 'h1', 'author', 'click:Like']));
  });
  it('drops cookie banner, session token, ad id and rare clicks', () => {
    expect(drop.banner).toBe('constant on every page');
    expect(drop.session).toBe('looks like a secret');
    expect(drop.adid).toBe('changes on every load');
    expect(drop['click:Accept all cookies']).toBe('banner or consent control');
    expect(drop['click:Share']).toBe('rare');
  });
  it('keeps the title although every title is unique, and starts in review with everything enabled', () => {
    expect(p.status).toBe('review');
    expect(p.samples).toBe(101);
    expect(p.fields.every((f) => f.enabled)).toBe(true);
  });
  it('keeps nothing from samples with no useful field', () => {
    const empty = scoreSamples('a.com', Array.from({ length: 30 }, () => ({ k: 'page', p: '/', f: { banner: 'We use cookies' } }) as Sample), 1);
    expect(empty.fields).toEqual([]);
    expect(empty.dropped).toHaveLength(1);
  });
  it('drops a field that is present in too few samples', () => {
    const s = [...samples, ...[]].map((x, i) => (x.k === 'page' && i < 20 ? { ...x, f: { ...x.f, rare: `Odd ${i}` } } : x));
    expect(scoreSamples('a.com', s, 1).dropped.find((d) => d.key === 'rare')?.reason).toBe('rare');
  });
  it('never puts a sampled value in the profile', () => {
    const json = JSON.stringify(p);
    expect(json).not.toContain('Senate passes');
    expect(json).not.toContain('Jane Doe');
    expect(looksSecret(json)).toBe(false);
  });
});

function memory(files: Record<string, string>): FileAdapter {
  return { exists: async (p) => p in files || p.split('/').length <= 2, list: async () => ({ files: [], folders: [] }), read: async (p) => files[p], write: async (p, d) => void (files[p] = d), remove: async (p) => void delete files[p], mkdir: async () => {} };
}
describe('ProfileStore', () => {
  it('scores a samples file, deletes it, then toggles and starts', async () => {
    const files: Record<string, string> = { 'Website Usage/learning/news.example.com.samples.json': JSON.stringify({ domain: 'news.example.com', samples: samples.map((x) => (x.k === 'page' ? { ...x, f: { ...x.f, session: undefined } } : x)) }), 'Website Usage/learning/news.example.com.progress.json': '{"domain":"news.example.com"}' };
    const store = new ProfileStore(memory(files));
    expect(await store.scorePending('news.example.com', 1)).toBe('scored');
    expect(Object.keys(files)).toEqual(['Website Usage/profiles/news.example.com.json']);
    expect((await store.toggle('news.example.com', 'author', false))?.fields.find((f) => f.key === 'author')?.enabled).toBe(false);
    expect((await store.start('news.example.com'))?.status).toBe('active');
    expect((await store.phase('news.example.com', DEFAULT_CONFIG))?.phase).toBe('active');
    await store.discard('news.example.com');
    expect(Object.keys(files)).toEqual([]);
    expect(await store.phase('news.example.com', { ...DEFAULT_CONFIG, learnSites: ['news.example.com'] })).toMatchObject({ phase: 'learning' });
  });
});
