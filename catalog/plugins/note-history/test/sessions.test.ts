import { mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Sessions, type SessionNote } from '../src/sessions';
import { FakeVault } from './fakes';

const NOTE = '/work/trips/Lake.md';
let dir: string;
let notes: SessionNote[];
let now: number;
const row = (ms: number) => JSON.stringify({ type: 'call-started', timestamp: new Date(ms).toISOString(), toolUseId: 't', name: 'Write', input: { file_path: NOTE } });
function session(id: string, text: string, file = join(dir, 'projects', `${id}.jsonl`)): string {
  writeFileSync(file, `${text}\n`);
  notes.push({ id, name: `Session ${id}`, transcript: file });
  return file;
}
const sessions = () => new Sessions(() => notes, () => [join(dir, 'projects')], [20, 60]);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'nh-claude-'));
  mkdirSync(join(dir, 'projects'));
  notes = [];
  now = Date.now();
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('finding the session', () => {
  it('reads the transcripts that were just written', async () => {
    session('a', row(now - 100));
    session('b', '');
    expect(await sessions().who(NOTE, [now])).toEqual({ id: 'a', name: 'Session a' });
  });
  it('looks again when the transcript is written a moment later', async () => {
    const file = session('a', '');
    setTimeout(() => writeFileSync(file, `${row(now - 1)}\n`), 40);
    expect((await sessions().who(NOTE, [now]))?.id).toBe('a');
  });
  it('reads only the end of a long one', async () => {
    session('a', `${row(now - 100)}\n${'x'.repeat(2 * 1024 * 1024)}`);
    expect(await sessions().who(NOTE, [now])).toBeNull();
    notes = [];
    session('b', `${'x'.repeat(3 * 1024 * 1024)}\n${row(now - 100)}`);
    expect((await sessions().who(NOTE, [now]))?.id).toBe('b');
  });
  it('leaves out old transcripts, and files that are not Claude Code’s', async () => {
    const old = session('a', row(now - 100));
    utimesSync(old, new Date(now - 3_600_000), new Date(now - 3_600_000));
    const outside = session('b', row(now - 100), join(dir, 'b.jsonl'));
    symlinkSync(outside, join(dir, 'projects', 'c.jsonl'));
    notes.push({ id: 'c', name: 'c', transcript: join(dir, 'projects', 'c.jsonl') }, { id: 'd', name: 'd', transcript: join(dir, 'projects', '..', 'b.jsonl') });
    expect(await sessions().who(NOTE, [now])).toBeNull();
  });
  it('gives none when a second write at another time was not the session’s, or the change is old', async () => {
    session('a', row(now - 100));
    expect(await sessions().who(NOTE, [now, now - 500])).toBeNull();
    session('b', row(now - 100_000));
    expect(await sessions().who(NOTE, [now - 90_000])).toBeNull();
  });
});

describe('keeping the name', () => {
  let v: FakeVault;
  let asked: string[];
  beforeEach(async () => {
    v = new FakeVault();
    asked = [];
    v.who = async (path) => (asked.push(path), { id: 'a', name: 'Plan a rainy Saturday' });
    v.put('A.md', 'a\n');
    await v.history.check('A.md', v.stat('A.md'));
  });
  afterEach(() => v.remove());
  const named = async () => (await v.changes('A.md')).map((c) => c.session?.name);

  it('adds it to a change from outside', async () => {
    await v.outside('A.md', 'a\nb\n');
    await v.settled();
    expect(await named()).toEqual(['Plan a rainy Saturday']);
  });
  it('never looks for typing, going back, or what changed while Helenite was closed', async () => {
    const view = v.open('A.md');
    await v.type(view, 'a\nb\n');
    await v.history.goBack('A.md', (await v.changes('A.md'))[0]!.id);
    v.put('A.md', 'c\n');
    await v.history.check('A.md', { mtime: 1, size: 2 });
    expect(await v.rows('A.md')).toHaveLength(3);
    expect(asked).toEqual([]);
  });
  it('goes on recording while it looks, and names the right change', async () => {
    let answer!: (s: { id: string; name: string }) => void;
    v.who = () => new Promise((done) => (answer = done));
    await v.outside('A.md', 'a\nb\n');
    const first = answer;
    await v.outside('A.md', 'a\nb\nc\n');
    first({ id: 'a', name: 'First' });
    await new Promise((done) => setTimeout(done, 5));
    expect(await named()).toEqual(['First', undefined]);
  });
  it('tells the search of a second write that showed nothing new', async () => {
    let seen: readonly number[] = [];
    v.who = (_path, times) => ((seen = times), new Promise(() => undefined));
    await v.outside('A.md', 'a\nb\n');
    await v.outside('A.md', 'a\nb\n');
    expect(seen).toHaveLength(2);
  });
});
