import { describe, expect, it } from 'vitest';
import { cardOf, cards, lines, parse, type Doc } from '../src/format';
import { addCard, addLine, patchCard, remove } from '../src/edit';
import { merge } from '../src/merge';

const BASE: Doc = parse(JSON.stringify({
  nodes: [
    { id: 'a', type: 'text', text: 'a', x: 0, y: 0, width: 100, height: 100 },
    { id: 'b', type: 'text', text: 'b', x: 200, y: 0, width: 100, height: 100 },
    { type: 'mystery' },
  ],
  edges: [{ id: 'e', fromNode: 'a', toNode: 'b' }],
}));
const T = { type: 'text', x: 0, y: 500, width: 10, height: 10 };

describe('changed in two places', () => {
  it('takes theirs when nothing changed here, and ours when nothing changed there', () => {
    const other = patchCard(BASE, 'a', { x: 9 });
    expect(merge(BASE, BASE, other).doc).toBe(other);
    expect(merge(BASE, other, parse(JSON.stringify({ ...BASE.rest }))).doc).toBe(other);
  });

  it('keeps a card added on each side', () => {
    const { doc, copies } = merge(BASE, addCard(BASE, { ...T, text: 'mine' }).doc, addCard(BASE, { ...T, text: 'theirs' }).doc);
    expect(cards(doc).map((c) => c.text)).toEqual(['a', 'b', 'theirs', 'mine']);
    expect(copies).toEqual([]);
    expect(doc.nodes).toContainEqual({ type: 'mystery' });
  });

  it('puts a move here and new text there on one card', () => {
    const { doc } = merge(BASE, patchCard(BASE, 'a', { x: 50 }), patchCard(BASE, 'a', { text: 'new', color: '1' }));
    expect(cardOf(doc, 'a')).toMatchObject({ x: 50, text: 'new', color: '1' });
  });

  it('keeps both texts of a card written in twice', () => {
    const { doc, copies } = merge(BASE, patchCard(BASE, 'a', { text: 'mine' }), patchCard(BASE, 'a', { text: 'theirs' }));
    expect(cardOf(doc, 'a')!.text).toBe('mine');
    expect(cardOf(doc, copies[0]!)).toMatchObject({ text: 'theirs', x: 140 });
  });

  it('deletes here, unless something was written there', () => {
    expect(cardOf(merge(BASE, remove(BASE, 'a'), patchCard(BASE, 'a', { x: 1 })).doc, 'a')).toBeUndefined();
    expect(cardOf(merge(BASE, remove(BASE, 'a'), patchCard(BASE, 'a', { text: 'new' })).doc, 'a')).toBeDefined();
  });

  it('deletes there, unless something was written here or the card is held', () => {
    const moved = patchCard(BASE, 'a', { x: 1 });
    expect(cardOf(merge(BASE, moved, remove(BASE, 'a')).doc, 'a')).toBeUndefined();
    expect(cardOf(merge(BASE, moved, remove(BASE, 'a'), { held: new Set(['a']) }).doc, 'a')).toBeDefined();
    expect(cardOf(merge(BASE, patchCard(BASE, 'a', { text: 'x' }), remove(BASE, 'a')).doc, 'a')).toBeDefined();
  });

  it('drops a line drawn there to a card deleted here', () => {
    const theirs = addLine(BASE, { id: 'b', side: 'left' }, { id: 'a', side: 'right' }).doc;
    expect(lines(merge(BASE, remove(BASE, 'a'), theirs).doc)).toEqual([]);
  });

  it('leaves the other side alone in what it does not know', () => {
    const theirs: Doc = { ...BASE, rest: { ...BASE.rest, extra: { a: 1 } } };
    const { doc } = merge(BASE, patchCard(BASE, 'a', { x: 3 }), theirs);
    expect(doc.rest.extra).toEqual({ a: 1 });
  });
});
