import { describe, expect, it } from 'vitest';
import { blocks } from '../src/message';

const shown = (text: string) => blocks(text).map((b) => [b.kind, ...b.spans.map((s) => (s.kind === 'text' ? s.text : `${s.kind}(${s.text})`))]);

describe('blocks', () => {
  it('splits paragraphs and keeps the lines in them', () => {
    expect(shown('Two ways:\n\n1. one\n2. two\n\n\nend')).toEqual([['text', 'Two ways:'], ['text', '1. one\n2. two'], ['text', 'end']]);
  });
  it('formats headings, bold, code and web links', () => {
    expect(shown('## A `b`\nuse **`x` now**, `a**b**` and [docs](https://a.b/c)')).toEqual([
      ['heading', 'A ', 'code(b)'], ['text', 'use ', 'strong(x now)', ', ', 'code(a**b**)', ' and ', 'link(docs)'],
    ]);
  });
  it('never formats code blocks and tables, and closes an open one at the end', () => {
    expect(shown('a\n```dataviewjs\n**x**\n\ny\n```\n| a | b |\n|---|---|\nz')).toEqual([
      ['text', 'a'], ['code', '**x**\n\ny'], ['code', '| a | b |\n|---|---|'], ['text', 'z'],
    ]);
    expect(shown('```\nleft open')).toEqual([['code', 'left open']]);
  });
  it('leaves other addresses, embeds and HTML as text', () => {
    const text = '[x](javascript:alert(1)) ![[secret]] <img src=x onerror=y>';
    expect(shown(text)).toEqual([['text', text]]);
  });
});
