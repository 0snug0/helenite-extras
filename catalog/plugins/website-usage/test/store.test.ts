import { describe, expect, it } from 'vitest';
import { serializeEvent, type PostEvent, type TimeEvent } from '@helenite/usage-schema';
import { UsageStore, type FileAdapter } from '../src/store';
import { toCsv, yearInReview } from '../src/exporter';
import { DEFAULT_FILTERS, insights } from '../src/aggregate';

function memory(files: Record<string, string>): FileAdapter & { files: Record<string, string> } {
  const dirs = new Set(['Website Usage']);
  return {
    files,
    exists: async (p) => p in files || dirs.has(p),
    list: async (p) => ({ files: Object.keys(files).filter((f) => f.startsWith(`${p}/`)), folders: [] }),
    read: async (p) => files[p],
    write: async (p, d) => void (files[p] = d),
    remove: async (p) => void delete files[p],
    mkdir: async (p) => void dirs.add(p),
  };
}
const t = (domain: string, day: string): TimeEvent => ({ t: 'time', ts: 1, day, domain, secs: 60 });
const p = (id: string, day: string, o: Partial<PostEvent> = {}): PostEvent => ({ t: 'post', ts: 5, day, domain: 'reddit.com', path: '/x', action: 'upvote', id, title: `T ${id}`, sub: 'a', ...o });
const file = (...e: (TimeEvent | PostEvent)[]) => e.map(serializeEvent).join('\n') + '\n';

describe('store', () => {
  const setup = () =>
    memory({
      'Website Usage/events-2026-12-01.jsonl': file(t('github.com', '2026-12-01'), p('1', '2026-12-01')),
      'Website Usage/events-2026-12-02.jsonl': file(t('reddit.com', '2026-12-02')) + 'garbage line\n',
      'Website Usage/_config.json': '{"paused":true,"detailSites":["reddit.com"],"neverSites":[]}',
    });

  it('loads events and config, skipping bad lines', async () => {
    const r = await new UsageStore(setup()).load();
    expect(r.events).toHaveLength(3);
    expect(r.config.paused).toBe(true);
    expect(r.hasData).toBe(true);
  });
  it('reports no data for a missing folder', async () => {
    const r = await new UsageStore({ ...memory({}), exists: async () => false }).load();
    expect(r).toMatchObject({ hasData: false, events: [] });
  });
  it('deletes a site and removes files left empty', async () => {
    const fs = setup();
    expect(await new UsageStore(fs).deleteSite('reddit.com')).toBe(2);
    expect(Object.keys(fs.files)).toContain('Website Usage/events-2026-12-01.jsonl');
    expect(Object.keys(fs.files)).not.toContain('Website Usage/events-2026-12-02.jsonl');
    expect(fs.files['Website Usage/events-2026-12-01.jsonl']).toContain('github.com');
  });
  it('deletes older than a day, and all', async () => {
    const fs = setup();
    await new UsageStore(fs).deleteBefore('2026-12-02');
    expect(Object.keys(fs.files).filter((k) => k.includes('events'))).toEqual(['Website Usage/events-2026-12-02.jsonl']);
    await new UsageStore(fs).deleteAll();
    expect(Object.keys(fs.files).filter((k) => k.includes('events'))).toEqual([]);
    expect(fs.files['Website Usage/_config.json']).toBeDefined();
  });
  it('writes the config with an updated stamp', async () => {
    const fs = setup();
    const store = new UsageStore(fs);
    const next = await store.saveConfig({ ...(await store.loadConfig()), paused: false });
    expect(next.updated).toBeGreaterThan(0);
    expect(JSON.parse(fs.files['Website Usage/_config.json']).paused).toBe(false);
  });
});

describe('export', () => {
  const posts = [p('1', '2026-12-01', { title: 'A, "quoted" title', score: 10 }), p('2', '2026-12-02', { action: 'open' })];
  it('quotes csv cells', () => {
    const csv = toCsv(posts);
    expect(csv.split('\n')[0]).toContain('subreddit');
    expect(csv).toContain('"A, ""quoted"" title"');
  });
  it('writes a review note with counts and liked posts', () => {
    const md = yearInReview('2026', posts, insights(posts, 'reddit.com', { ...DEFAULT_FILTERS, range: 'all' }, '2026-12-16'));
    expect(md).toContain('# Year in review 2026');
    expect(md).toContain('- Liked: 1');
    expect(md).toContain('r/a');
  });
});
