import { mkdir, mkdtemp, realpath, rm, stat, symlink, utimes, writeFile, open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Conversations, projectFolders, type Files } from '../src/conversations';

const row = (text: string) => `${JSON.stringify({ type: 'user', message: { content: text } })}\n`;
const go = () => new AbortController().signal;
let root = '';
let projects = '';
let opened: string[] = [];
let atOnce = 0;
let most = 0;
let files: Files;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'search-'));
  projects = join(root, 'projects');
  await mkdir(join(projects, 'a'), { recursive: true });
  opened = [];
  atOnce = most = 0;
  files = {
    realpath: (p) => realpath(p),
    stat: (p) => stat(p),
    open: async (p, flags) => {
      opened.push(p);
      most = Math.max(most, ++atOnce);
      const f = await open(p, flags);
      return { read: (b, o, l, at) => f.read(b, o, l, at), close: () => (atOnce--, f.close()) };
    },
  };
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('Conversations', () => {
  it('reads a file once, and again only after it changed', async () => {
    const path = join(projects, 'a/1.jsonl');
    await writeFile(path, row('one'));
    const c = new Conversations(files, () => [projects]);
    expect((await c.read(path, go())).map((m) => m.text)).toEqual(['one']);
    await c.read(path, go());
    expect(opened).toHaveLength(1);
    await writeFile(path, row('one') + row('two'));
    await utimes(path, new Date(), new Date(Date.now() + 5000));
    expect((await c.read(path, go())).map((m) => m.text)).toEqual(['one', 'two']);
    expect(opened).toHaveLength(2);
  });
  it('opens nothing outside the projects folder, and no other kind of file', async () => {
    await writeFile(join(root, 'secret.jsonl'), row('secret'));
    await writeFile(join(projects, 'a/notes.txt'), row('text'));
    await symlink(join(root, 'secret.jsonl'), join(projects, 'a/link.jsonl'));
    const c = new Conversations(files, () => [projects, join(root, 'missing')]);
    for (const p of [join(root, 'secret.jsonl'), `${projects}/../secret.jsonl`, `${projects}/a/link.jsonl`, `${projects}/a/notes.txt`, `${projects}/gone.jsonl`, null, 3]) {
      expect(await c.read(p, go())).toEqual([]);
    }
    expect(opened).toEqual([]);
  });
  it('reads a few files at once and keeps nothing of a cancelled one', async () => {
    const paths = Array.from({ length: 20 }, (_, i) => join(projects, `a/${i}.jsonl`));
    await Promise.all(paths.map((p, i) => writeFile(p, row(`m${i}`))));
    const c = new Conversations(files, () => [projects]);
    const stop = new AbortController();
    const first = Promise.all(paths.map((p) => c.read(p, stop.signal)));
    stop.abort();
    expect((await first).flat()).toEqual([]);
    expect(opened.length).toBeLessThanOrEqual(4);
    expect((await Promise.all(paths.map((p) => c.read(p, go())))).map(([m]) => m.text)).toEqual(paths.map((_, i) => `m${i}`));
    expect(most).toBeLessThanOrEqual(4);
  });
  it('stops where enough was read, and does not take that for the whole', async () => {
    const path = join(projects, 'a/long.jsonl');
    await writeFile(path, row('one') + row('x'.repeat(600 * 1024)) + row('last'));
    const c = new Conversations(files, () => [projects]);
    expect((await c.read(path, go(), (m) => m.length > 0)).map((m) => m.text)).toEqual(['one']);
    expect(await c.read(path, go())).toHaveLength(3);
  });
  it('finds nothing without access to files', async () => {
    expect(await new Conversations(null, () => [projects]).read(join(projects, 'a/1.jsonl'), go())).toEqual([]);
  });
});

describe('projectFolders', () => {
  it('has each account folder once', () => {
    expect(projectFolders(['/x/', '/x'])).toContain('/x/projects');
    expect(projectFolders(['/x/', '/x/']).filter((f) => f === '/x/projects')).toHaveLength(1);
  });
});
