import { describe, expect, it } from 'vitest';
import { headingTarget, insertion, shownText } from '../src/insert';
import { matchHeadings, matchNotes, type Candidate } from '../src/match';
import { linkQuery } from '../src/trigger';

const note = (name: string, extra: Partial<Candidate> = {}): Candidate => ({ path: `${name}.md`, name, folder: '', aliases: [], mtime: 0, ...extra });
const session = (name: string, mtime: number) => note(name, { mtime, session: { created: mtime } });

describe('order', () => {
  const notes = [
    session('Plan the trip app', 1), session('Trip bug', 4), session('Trip docs', 3), session('Trip demo', 2),
    note('Road trip playlist', { mtime: 9 }),
    note('Money for the summer', { aliases: ['Trip budget'] }),
    note('Trip planner'),
    note('Unrelated', { mtime: 99 }),
  ];

  it('is names that start with the word, aliases, other matches, then three sessions', () => {
    expect(matchNotes(notes, 'trip').map((r) => `${r.kind} ${r.title}`)).toEqual([
      'note Trip planner', 'alias Trip budget', 'note Road trip playlist', 'session Trip bug', 'session Trip docs', 'session Trip demo',
    ]);
  });
  it('keeps room for sessions under the limit', () => {
    expect(matchNotes(notes, 'trip', 4).map((r) => r.title)).toEqual(['Trip planner', 'Trip bug', 'Trip docs', 'Trip demo']);
  });
  it('lists the newest first before anything is typed, and finds by folder', () => {
    expect(matchNotes(notes, '')[0]!.title).toBe('Unrelated');
    expect(matchNotes([note('Lake', { folder: 'Projects' })], 'proj').map((r) => r.title)).toEqual(['Lake']);
  });
  it('is empty with no match', () => expect(matchNotes(notes, 'zzz')).toEqual([]));
});

it('headings start with the word first and carry what they sit under', () => {
  const headings = [{ level: 2, heading: 'Saturday' }, { level: 3, heading: 'Car park' }, { level: 2, heading: 'Packing list' }];
  expect(matchHeadings(headings, 'pa')).toEqual([
    { heading: 'Packing list', level: 2, parents: [] },
    { heading: 'Car park', level: 3, parents: ['Saturday'] },
  ]);
});

describe('when the list opens', () => {
  const at = (doc: string) => {
    const lines = doc.replace('‸', '\u0000').split('\n');
    const line = lines.findIndex((l) => l.includes('\u0000'));
    const ch = lines[line]!.indexOf('\u0000');
    lines[line] = lines[line]!.replace('\u0000', '');
    return linkQuery((n) => lines[n]!, line, ch);
  };

  it('opens after [[ for notes, and after # for headings', () => {
    expect(at('see [[tri‸')).toMatchObject({ mode: 'note', word: 'tri', start: 6 });
    expect(at('[[‸]]')).toMatchObject({ mode: 'note', word: '' });
    expect(at('[[Trip planner#pa‸')).toMatchObject({ mode: 'heading', note: 'Trip planner', word: 'pa' });
    expect(at('[[#pa‸')).toMatchObject({ mode: 'heading', note: '' });
    expect(at('- item\n\n    [[a‸')).not.toBeNull();
    expect(at('```\ncode\n```\n[[a‸')).not.toBeNull();
    expect(at('a `b` [[c‸')).not.toBeNull();
  });
  it.each([
    'no brackets‸', '![[pho‸', '\\[[a‸', '[[done]] then‸', '[[a|shown‸', '[[a#^bl‸', '`[[a‸', '```\n[[a‸', '~~~md\n```\n[[a‸\n~~~',
    '> ```\n> [[a‸', 'text\n\n    [[a‸', '\n\tfoo\n\t[[a‸',
  ])('stays closed for %j', (doc) => expect(at(doc)).toBeNull());
});

describe('what Enter writes', () => {
  // The line after writing, with ‸ for the cursor.
  const write = (before: string, after: string, link: string) => {
    const start = before.lastIndexOf('[[') + 2;
    const done = insertion(link, after);
    const out = before.slice(0, start) + done.text + after.slice(done.eat);
    return out.slice(0, start + done.cursor) + '‸' + out.slice(start + done.cursor);
  };

  it('closes the link once, whatever is already there', () => {
    expect(write('[[tri', '', 'Trip')).toBe('[[Trip]]‸');
    expect(write('[[tri', ']]', 'Trip')).toBe('[[Trip]]‸');
    expect(write('[[tri', ']', 'Trip')).toBe('[[Trip]]‸');
    expect(write('[[tri', ']] and [[x]]', 'Trip')).toBe('[[Trip]]‸ and [[x]]');
    expect(write('[[tri', ' and [[x]]', 'Trip')).toBe('[[Trip]]‸ and [[x]]');
    expect(write('[[tri', ' more', 'Money|Trip budget')).toBe('[[Money|Trip budget]]‸ more');
  });
  it('replaces the rest of a link being edited and keeps its heading or shown text', () => {
    expect(write('[[Tr', 'ip planner]] x', 'Trip')).toBe('[[Trip]]‸ x');
    expect(write('[[Tr', 'ip|the plan]] x', 'Road|alias')).toBe('[[Road|the plan]]‸ x');
  });
  it('drops what would break a link', () => {
    expect(headingTarget('A | B: #c [[d]]')).toBe('A B c d');
    expect(shownText('Fix [[links]] | now')).toBe('Fix links now');
  });
});
