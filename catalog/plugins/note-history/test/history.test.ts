import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KEPT, PAUSE } from '../src/rules';
import { FakeVault } from './fakes';

let v: FakeVault;
const start = (path: string, text: string) => (v.put(path, text), v.history.check(path, v.stat(path)));

beforeEach(() => void (v = new FakeVault()));
afterEach(() => v.remove());

describe('recording', () => {
  it('takes one copy first, with no change listed, and writes nothing in the vault', async () => {
    await start('A.md', 'one\n');
    expect(await v.rows('A.md')).toEqual([]);
    await v.outside('A.md', 'one\ntwo\n');
    expect(await v.rows('A.md')).toEqual(['outside +1 -0']);
    expect(v.files(v.root)).toEqual(['A.md']);
    expect(v.files(v.user).some((f) => f.endsWith('note.json'))).toBe(true);
  });

  it('typing is one change until a pause of five minutes', async () => {
    await start('A.md', 'a\n');
    const view = v.open('A.md');
    await v.type(view, 'a\nb\n');
    v.now += PAUSE;
    await v.type(view, 'a\nb\nc\n');
    expect(await v.rows('A.md')).toEqual(['you +2 -0']);
    v.now += PAUSE + 1;
    await v.type(view, 'a\nb\nc\nd\n');
    expect(await v.rows('A.md')).toEqual(['you +2 -0', 'you +1 -0']);
  });

  it('a change from outside is always its own, and splits typing', async () => {
    await start('A.md', 'a\n');
    const view = v.open('A.md');
    await v.type(view, 'a\nb\n');
    await v.outside('A.md', 'a\nb\nx\n');
    await v.outside('A.md', 'a\nb\nx\ny\n');
    await v.type(view, 'a\n');
    expect(await v.rows('A.md')).toEqual(['you +1 -0', 'outside +1 -0', 'outside +1 -0', 'you +0 -3']);
  });

  it('typing taken back leaves no row', async () => {
    await start('A.md', 'a\n');
    const view = v.open('A.md');
    await v.type(view, 'a\nb\n');
    await v.type(view, 'a\n');
    expect(await v.rows('A.md')).toEqual([]);
  });

  it('a box ticked in reading view is yours; another change at that moment is not', async () => {
    await start('A.md', '- [ ] a\n- [ ] b\n');
    v.ticked = true;
    await v.outside('A.md', '- [x] a\n- [ ] b\n');
    v.now += PAUSE + 1;
    await v.outside('A.md', 'gone\n');
    expect(await v.rows('A.md')).toEqual(['you +1 -1', 'outside +1 -2']);
  });

  it('keeps typing that a change from outside replaces before it was saved', async () => {
    await start('A.md', 'a\n');
    v.open('A.md').data = 'a\nmy words\n';
    await v.outside('A.md', 'a\nagent\n');
    expect(await v.rows('A.md')).toEqual(['you +1 -0', 'outside +1 -1']);
    const [, last] = await v.changes('A.md');
    await v.history.goBack('A.md', last!.id);
    expect(v.disk('A.md')).toBe('a\nmy words\n');
  });

  it('leaves out session notes and notes over 1 MB', async () => {
    await start('S.md', '---\nhelenite: session\n---\na\n');
    await v.outside('S.md', '---\nhelenite: session\n---\nb\n');
    await start('L.md', 'x'.repeat(1024 * 1024 + 1));
    expect(await v.history.list('S.md')).toEqual({ changes: [], skipped: 'session' });
    expect(await v.history.list('L.md')).toEqual({ changes: [], skipped: 'large' });
    expect(v.files(v.user)).toEqual([]);
  });

  it('other line ends alone are no change', async () => {
    await start('A.md', 'a\r\nb\r\n');
    await v.outside('A.md', 'a\nb\n');
    expect(await v.rows('A.md')).toEqual([]);
  });

  it('a file emptied and then filled by another program is one change', async () => {
    await start('A.md', 'a\nb\n');
    v.write('A.md', '');
    v.put('A.md', 'a\nc\n');
    await v.settled();
    await v.outside('A.md', 'a\nc\n');
    expect(await v.rows('A.md')).toEqual(['outside +1 -1']);
  });

  it('what changed while Helenite was closed is one change, at the time the file has', async () => {
    await start('A.md', 'a\n');
    v.put('A.md', 'a\nb\n');
    const time = Math.floor(v.now / 1000) * 1000 - 60_000;
    v.touch('A.md', time);
    await v.history.check('A.md', v.stat('A.md'));
    await v.history.check('A.md', v.stat('A.md'));
    const changes = await v.changes('A.md');
    expect(changes.map((c) => [c.by, c.at])).toEqual([['outside', time]]);
  });
});

describe('keeping', () => {
  it('the history goes with a renamed note', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    v.put('B.md', 'b\n');
    await v.history.moved('A.md', 'B.md');
    await v.outside('B.md', 'c\n');
    expect(await v.rows('B.md')).toEqual(['outside +1 -1', 'outside +1 -1']);
    const [first] = await v.changes('B.md');
    await v.history.goBack('B.md', first!.id);
    expect(v.disk('B.md')).toBe('a\n');
  });

  it('drops changes older than 30 days with their texts, and notes long gone', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    v.now += KEPT - 1000;
    await v.outside('A.md', 'c\n');
    v.now += 2000;
    await v.history.check('A.md', v.stat('A.md'));
    expect(await v.rows('A.md')).toEqual(['outside +1 -1']);
    expect(v.files(v.user).filter((f) => f.endsWith('.gz'))).toHaveLength(2);

    await v.history.dropGone(['A.md']);
    expect(await v.rows('A.md')).toHaveLength(1);
    v.now = Date.now() + KEPT + 1000;
    await v.history.dropGone([]);
    expect(v.files(v.user).filter((f) => f.endsWith('.gz'))).toEqual([]);
  });

  it('keeps only the texts a change names while you type', async () => {
    await start('A.md', '0\n');
    const view = v.open('A.md');
    for (let i = 1; i < 6; i++) await v.type(view, `0\n${i}\n`);
    expect(v.files(v.user).filter((f) => f.endsWith('.gz'))).toHaveLength(2);
    expect(v.files(v.user).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('going back', () => {
  const ODD = '\uFEFF# Título\r\n\r\ntabs\tand  spaces  \r\n😀 no last line end';

  it('and back from that leaves the note byte for byte as it was', async () => {
    await start('A.md', ODD);
    const agent = 'all of it\nreplaced\n';
    await v.outside('A.md', agent);
    const bytes = Buffer.from(ODD, 'utf8');
    const [change] = await v.changes('A.md');
    expect(await v.history.goBack('A.md', change!.id)).toBe(true);
    expect(Buffer.from(v.disk('A.md')).equals(bytes)).toBe(true);
    const back = (await v.changes('A.md')).at(-1)!;
    expect(back.by).toBe('back');
    await v.history.goBack('A.md', back.id);
    expect(v.disk('A.md')).toBe(agent);
    await v.history.goBack('A.md', (await v.changes('A.md')).at(-1)!.id);
    expect(Buffer.from(v.disk('A.md')).equals(bytes)).toBe(true);
    expect((await v.changes('A.md')).map((c) => c.by)).toEqual(['outside', 'back', 'back', 'back']);
  });

  it('saves and keeps typing that is not saved yet', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    const view = v.open('A.md');
    view.data = 'b\nnot saved yet\n';
    const [change] = await v.changes('A.md');
    await v.history.goBack('A.md', change!.id);
    expect(v.disk('A.md')).toBe('a\n');
    expect(view.data).toBe('a\n');
    expect(await v.rows('A.md')).toEqual(['outside +1 -1', 'you +1 -0', 'back +1 -2']);
    await v.history.goBack('A.md', (await v.changes('A.md')).at(-1)!.id);
    expect(v.disk('A.md')).toBe('b\nnot saved yet\n');
  });

  it('keeps what is typed, or written from outside, at the very moment of going back', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    const view = v.open('A.md');
    const [change] = await v.changes('A.md');
    v.beforeReplace = () => {
      view.data = 'b\none more key\n';
      v.beforeReplace = () => v.write('A.md', 'an agent, just now\n');
    };
    await v.history.goBack('A.md', change!.id);
    expect(v.disk('A.md')).toBe('a\n');
    const texts = await Promise.all((await v.changes('A.md')).map((c) => v.store.text('A.md', c.after)));
    expect(texts).toEqual(['b\n', 'b\none more key\n', 'an agent, just now\n', 'a\n']);
  });

  it('keeps the text there now even when the note is one whose changes are not kept', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    const big = 'x'.repeat(1024 * 1024 + 1);
    await v.outside('A.md', big);
    const [change] = await v.changes('A.md');
    await v.history.goBack('A.md', change!.id);
    expect(v.disk('A.md')).toBe('a\n');
    await v.history.goBack('A.md', (await v.changes('A.md')).at(-1)!.id);
    expect(v.disk('A.md') === big).toBe(true);
  });

  it('writes nothing when the old text is damaged, typing could not be saved, or the note never rests', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    const [change] = await v.changes('A.md');
    const { saveTyping, replace } = v;
    v.saveTyping = async () => { throw new Error('disk full'); };
    await expect(v.history.goBack('A.md', change!.id)).rejects.toThrow('disk full');
    v.saveTyping = saveTyping;
    v.replace = async () => false;
    await expect(v.history.goBack('A.md', change!.id)).rejects.toThrow('keeps changing');
    v.replace = replace;
    v.store.text = async () => { throw new Error('A kept text is damaged.'); };
    await expect(v.history.goBack('A.md', change!.id)).rejects.toThrow('damaged');
    expect(v.disk('A.md')).toBe('b\n');
  });

  it('says so when the note already reads that way', async () => {
    await start('A.md', 'a\n');
    await v.outside('A.md', 'b\n');
    await v.outside('A.md', 'a\n');
    const [first] = await v.changes('A.md');
    expect(await v.history.goBack('A.md', first!.id)).toBe(false);
    expect(await v.rows('A.md')).toHaveLength(2);
  });
});
