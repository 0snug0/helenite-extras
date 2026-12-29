import { describe, expect, it } from 'vitest';
import { buildIndex } from '../src/index';
import { matchTags, tagQuery } from '../src/query';

/** `|` is the cursor. */
function at(text: string) {
  const lines = text.split('\n');
  const line = lines.findIndex((l) => l.includes('|'));
  const ch = lines[line]!.indexOf('|');
  const clean = lines.map((l) => l.replace('|', ''));
  return tagQuery((n) => clean[n]!, line, ch);
}

describe('tagQuery', () => {
  it('opens after # and a letter, at the start of a line or after a space', () => {
    expect(at('#t|')).toEqual({ start: 0, text: 't' });
    expect(at('Pay #mon|')).toEqual({ start: 4, text: 'mon' });
    expect(at('- #trip/ja|')).toEqual({ start: 2, text: 'trip/ja' });
    expect(at('see [[A]] #q1|')).toEqual({ start: 10, text: 'q1' });
  });

  it.each([
    ['a heading', '# Heading|'],
    ['a bare #', 'a #|'],
    ['a second heading mark', '##h|'],
    ['a heading of a note', '[[Note#Hea|'],
    ['a heading of this note', '[[#Hea|'],
    ['a note name with a space', '[[My Note #Hea|'],
    ['a Markdown link', '[x](My Note #a|'],
    ['inline code', 'run `git #abc|'],
    ['a code block', '```\n#abc|\n```'],
    ['indented code', 'text\n\n    #abc|'],
    ['properties', '---\ntitle: a #b|\n---'],
    ['a web address', 'https://a.com/page#top|'],
    ['only digits', 'issue #12|'],
    ['inside a word', 'a#b|'],
  ])('stays closed in %s', (_, text) => expect(at(text)).toBeNull());
});

describe('matchTags', () => {
  const tag = (t: string, line = 0) => ({ tag: t, position: { start: { line } } });
  const index = buildIndex([
    { path: 'a.md', name: 'a', mtime: 0, cache: { tags: [tag('#to-read'), tag('#trip/japan'), tag('#money')] } },
    { path: 'b.md', name: 'b', mtime: 0, cache: { tags: [tag('#to-read')] } },
    { path: 'now.md', name: 'now', mtime: 0, cache: { tags: [tag('#tri', 3)] } },
  ]);
  const match = (text: string) => matchTags(index, text, { path: 'now.md', line: 3 }).map((t) => t.key);

  it('offers tags in use, leaving out the one being typed', () => {
    expect(match('t')).toEqual(['to-read', 'trip', 'trip/japan']);
    expect(match('tri')).toEqual(['trip', 'trip/japan']);
    expect(match('jap')).toEqual(['trip/japan']);
  });

  it('keeps a tag typed in full first, and closes when it is all there is', () => {
    expect(match('Trip')).toEqual(['trip', 'trip/japan']);
    expect(match('money')).toEqual([]);
    expect(match('new')).toEqual([]);
  });
});
