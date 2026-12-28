import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { hash, projectNotes, type Notes } from '../src/local';
import { bringBack, Moved, send, update, type Marks, type OnlineNote, type OnlineNotes, type SyncDeps } from '../src/sync';

const yes = () => true;

/** An online copy that keeps to versions, and can fail before or after a write reaches it. */
class Cloud implements OnlineNotes {
  notes = new Map<string, OnlineNote>();
  n = 0;
  trip: () => 'before' | 'after' | null = () => null;
  between: () => void = () => {};
  set(p: string, text: string) { this.notes.set(p, { path: p, text, readable: true, version: String(++this.n) }); }
  text(p: string) { return this.notes.get(p)?.text; }
  async list() { const all = [...this.notes.values()].map((n) => ({ ...n })); this.between(); return all; }
  private write(p: string, version: string | null, fn: () => void) {
    const t = this.trip();
    if (t === 'before') throw new Error('offline');
    if ((this.notes.get(p)?.version ?? null) !== version) throw new Moved(p);
    fn();
    if (t === 'after') throw new Error('offline');
  }
  async put(n: { path: string; text: string; readable: boolean }, version: string | null) {
    this.write(n.path, version, () => this.notes.set(n.path, { ...n, version: String(++this.n) }));
  }
  async remove(p: string, version: string) { this.write(p, version, () => this.notes.delete(p)); }
}

let root: string;
let local: Notes;
let cloud: Cloud;
let d: SyncDeps;
const file = (p: string, text?: string) => {
  const abs = path.join(root, p);
  if (text !== undefined) (fs.mkdirSync(path.dirname(abs), { recursive: true }), fs.writeFileSync(abs, text));
  return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
};
const all = () => ({ paths: local.list(yes), readable: yes });
const go = () => update(d, yes, all);

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
  local = projectNotes(root);
  cloud = new Cloud();
  d = { local, online: cloud, marks: {}, save: async () => {}, today: () => '28 Dec 2026' };
});

describe('bringing notes back', () => {
  it('sends, then brings an online edit and a new note back', async () => {
    file('a.md', 'one');
    await go();
    expect(cloud.text('a.md')).toBe('one');
    cloud.set('a.md', 'one, two');
    cloud.set('New/b.md', 'b');
    expect(await bringBack(d, yes)).toEqual({ written: ['a.md', 'New/b.md'], beside: [], failed: [] });
    expect([file('a.md'), file('New/b.md')]).toEqual(['one, two', 'b']);
  });

  it('keeps the project’s version when both changed, and saves the other beside it once', async () => {
    file('a.md', 'one');
    await go();
    file('a.md', 'mine');
    cloud.set('a.md', 'theirs');
    const beside = 'a (online, 28 Dec 2026).md';
    expect((await bringBack(d, yes)).beside).toEqual([{ path: 'a.md', saved: beside }]);
    expect([file('a.md'), file(beside)]).toEqual(['mine', 'theirs']);
    d.marks = { 'a.md': { online: hash('one'), local: hash('one') } }; // as if saving the mark had failed
    await bringBack(d, yes);
    expect(local.list(yes)).toEqual([beside, 'a.md'].sort());
    await go();
    expect(cloud.text('a.md')).toBe('mine');
  });

  it('treats a note as changed in both places when the marks are gone', async () => {
    file('a.md', 'mine');
    cloud.set('a.md', 'theirs');
    await go();
    expect([file('a.md'), file('a (online, 28 Dec 2026).md'), cloud.text('a.md')]).toEqual(['mine', 'theirs', 'mine']);
  });

  it('saves an online edit of a note deleted here, and never fills an empty project’s place online', async () => {
    file('a.md', 'one');
    file('b.md', 'b');
    await go();
    fs.rmSync(path.join(root, 'a.md'));
    cloud.set('a.md', 'edited');
    await go();
    expect(file('a.md')).toBe(null);
    expect(file('a (online, 28 Dec 2026).md')).toBe('edited');
    expect(cloud.notes.has('a.md')).toBe(false);
    for (const p of local.list(yes)) fs.rmSync(path.join(root, p));
    await expect(go()).rejects.toThrow('none of the notes');
    expect(cloud.text('b.md')).toBe('b');
  });

  it('leaves a note online that may not be written here, and says so', async () => {
    cloud.set('Private/a.md', 'x');
    const got = await bringBack(d, (p) => p.startsWith('Chores/'));
    expect(got.failed).toEqual([{ path: 'Private/a.md', why: 'People online may not write here.' }]);
    await expect(update(d, () => false, all)).rejects.toThrow('could not be brought back');
    expect(cloud.text('Private/a.md')).toBe('x');
  });

  it('starts again when someone writes while it sends', async () => {
    file('a.md', 'one');
    await go();
    file('a.md', 'one, mine');
    let once = true;
    let lists = 0;
    cloud.between = () => { if (++lists === 2 && once) { once = false; cloud.set('a.md', 'one, theirs'); } };
    await go();
    expect(file('a.md')).toBe('one, mine');
    expect(file('a (online, 28 Dec 2026).md')).toBe('one, theirs');
  });

  it('does not send over an online note it has not brought back', async () => {
    file('a.md', 'one');
    cloud.set('a.md', 'theirs');
    await expect(send(d, all())).rejects.toBeInstanceOf(Moved);
    expect(cloud.text('a.md')).toBe('theirs');
  });

  it('writes nothing outside the project’s notes', () => {
    fs.symlinkSync(os.tmpdir(), path.join(root, 'link'));
    for (const p of ['../x.md', '.helenite/x.md', 'a/../../x.md', '/x.md', 'x.txt', 'link/x.md']) expect(() => local.write(p, 'x', null), p).toThrow();
  });
});

/** Repeatable random numbers. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Every edit adds a word to what its side shows. Whatever the order of edits, updates and failures, every word is in the
// project at the end.
describe('no order of edits, updates and failures loses text', () => {
  it.each(Array.from({ length: 300 }, (_, i) => i))('run %i', async (seed) => {
    const r = random(seed);
    const words: string[] = [];
    const paths = ['a.md', 'N/b.md', 'c.md'];
    let saved: Marks = {};
    let trouble = 0.25;
    d.save = async () => {
      if (r() < trouble / 2) throw new Error('disk full');
      saved = structuredClone(d.marks);
    };
    cloud.trip = () => (r() < trouble ? (r() < 0.5 ? 'before' : 'after') : null);
    const disk = local.write;
    d.local = { ...local, write: (p, t, e) => { if (r() < trouble / 2) throw new Error('disk full'); disk(p, t, e); } };
    const word = () => (words.push(`w${words.length}`), words.at(-1)!);
    const onlineEdit = () => {
      const p = paths[Math.floor(r() * paths.length)]!;
      cloud.set(p, `${cloud.text(p) ?? ''} ${word()}`);
    };
    cloud.between = () => { if (r() < trouble / 2) onlineEdit(); };
    for (let step = 0; step < 14; step++) {
      const x = r();
      const p = paths[Math.floor(r() * paths.length)]!;
      if (x < 0.3) file(p, `${file(p) ?? ''} ${word()}`);
      else if (x < 0.6) onlineEdit();
      else {
        d.marks = structuredClone(saved); // Helenite was started again since
        await (x < 0.75 ? bringBack(d, yes) : go()).catch(() => {});
      }
    }
    trouble = 0;
    d.marks = structuredClone(saved);
    await go();
    const text = local.list(yes).map((p) => file(p)).join(' ').split(/\s+/);
    for (const w of words) expect(text).toContain(w);
    for (const p of local.list(yes)) expect(cloud.text(p)).toBe(file(p));
  });
});
