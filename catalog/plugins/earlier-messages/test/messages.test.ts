import { describe, expect, it } from 'vitest';
import type { Message } from '../../search/src/transcript';
import { earlier, hoverText, MOST, oneLine, when } from '../src/messages';
import { firstOfSessions, inSession, type Read } from '../src/sessions';

const at = (n: number) => new Date(Date.UTC(2026, 11, 1, 0, n)).toISOString();
const you = (n: number, text: string): Message => ({ who: 'you', at: at(n), text });
const texts = (m: { text: string }[]) => m.map((x) => x.text);

describe('earlier', () => {
  it('leaves out commands, not paths', () => {
    expect(texts(earlier([you(1, '/clear'), you(2, '/ticket fix the map'), you(3, '/helenite-cc:ticket x'), you(4, '/Users/me/a.md is wrong'), you(5, 'see /clear')]))).toEqual(['/Users/me/a.md is wrong', 'see /clear']);
  });
  it('keeps one of each text, at its last time, whatever the spaces', () => {
    expect(earlier([you(1, 'run  it\nagain'), you(2, 'other'), you(3, 'run it again ')])).toEqual([{ at: at(2), text: 'other' }, { at: at(3), text: 'run it again' }]);
    expect(earlier([you(3, 'a'), you(1, 'a')])).toEqual([{ at: at(3), text: 'a' }]);
  });
  it('gives the last ones, oldest first', () => {
    const many = Array.from({ length: 30 }, (_, i) => you(i, `m${i}`));
    expect(texts(earlier([...many].reverse()))).toEqual(texts(many.slice(-MOST)));
  });
  it('leaves out pictures, and a message that is only one', () => {
    expect(texts(earlier([you(1, '![](file:///tmp/a.png)'), you(2, '[Image #1] what is this?'), you(3, '![](file:///tmp/a.png)\nwhat is this?')]))).toEqual(['what is this?']);
  });
  it('keeps the lines of a message; a row is one line', () => {
    expect(texts(earlier([you(1, 'a\n\n- b')]))).toEqual(['a\n\n- b']);
    expect(oneLine('a\n\n- b ')).toBe('a - b');
  });
  it('shows all of a message on hover, up to ten lines or 500 letters', () => {
    expect(hoverText('a\n\n- b')).toBe('a\n- b');
    expect(hoverText(Array(12).fill('x').join('\n'))).toBe(`${Array(10).fill('x').join('\n')}…`);
    expect(hoverText('x'.repeat(600))).toBe(`${'x'.repeat(500)}…`);
  });
});

describe('when', () => {
  const now = new Date(2026, 0, 2, 12);
  const on = (...d: [number, number, number, number, number]) => when(new Date(...d).toISOString(), now, 'en-GB');
  it('is the time today, else the day', () => {
    expect([on(2026, 0, 2, 10, 5), on(2026, 0, 1, 23, 59), on(2025, 11, 31, 9, 0), when('', now)]).toEqual(['10:05', 'Yesterday', '31 Dec 2025', '']);
    expect(when(new Date(2026, 2, 1, 9).toISOString(), new Date(2026, 5, 1), 'en-GB')).toBe('1 Mar');
  });
});

describe('sessions', () => {
  const files: Record<string, Message[]> = {};
  const read: Read = async (path, enough) => {
    const all = files[String(path)] ?? [];
    const end = enough ? all.findIndex((_, i) => enough(all.slice(0, i + 1))) + 1 : 0;
    return end ? all.slice(0, end) : all;
  };
  const note = (id: string, n: number, more = {}) => ({ helenite: 'session', session_id: id, created: at(n), transcript_path: id, ...more });

  it('a session has its own messages, not the agent\'s', async () => {
    files.a = [you(1, 'one'), { who: 'agent', at: at(2), text: 'done' }, you(3, 'two')];
    expect(texts(await inSession('a', [note('b', 1), note('a', 1)], read))).toEqual(['one', 'two']);
    expect(await inSession('none', [note('a', 1)], read)).toEqual([]);
    expect(await inSession('new', [note('new', 1, { transcript_path: null })], read)).toEqual([]);
  });
  it('the New session box has the first message of the sessions you started', async () => {
    Object.assign(files, { a: [you(1, '/model opus'), you(2, 'first'), you(3, 'second')], t: [you(4, 'ticket')], g: [you(5, 'agent')], p: [you(6, 'from my phone')], e: [] });
    const notes = [note('a', 1), note('t', 4, { origin: 'APP-1', agent: 'queue-worker' }), note('g', 5, { origin: 'agent:daily' }), note('p', 6, { origin: 'phone' }), note('e', 7)];
    expect(texts(earlier(await firstOfSessions(notes, read)))).toEqual(['first', 'from my phone']);
  });
  it('reads the newest, and goes further back only for as many as it shows', async () => {
    const seen: unknown[] = [];
    const notes = Array.from({ length: 70 }, (_, i) => note(`s${i}`, i));
    const got = await firstOfSessions(notes, async (p) => (seen.push(p), Number(String(p).slice(1)) % 2 ? [] : [you(1, `m${String(p)}`)]));
    expect(earlier(got)).toHaveLength(MOST);
    expect(seen).toHaveLength(40);
    expect(seen).toContain('s69');
  });
});
