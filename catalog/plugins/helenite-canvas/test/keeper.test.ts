import { describe, expect, it } from 'vitest';
import { cardOf, cards, parse, serialize, type Doc } from '../src/format';
import { addCard, moveTo, patchCard, remove } from '../src/edit';
import { Keeper } from '../src/keeper';

const START = serialize(parse(JSON.stringify({
  nodes: [
    { id: 'a', type: 'text', text: 'first', x: 0, y: 0, width: 100, height: 100 },
    { id: 'b', type: 'text', text: 'second', x: 200, y: 0, width: 100, height: 100 },
  ],
})));
const NEW = { type: 'text', text: 'from the agent', x: 0, y: 300, width: 100, height: 100 };

function setup(source = START) {
  const s = { disk: source, writes: 0, held: new Map<string, string>(), copies: [] as string[], broken: null as string | null, onWrite: undefined as (() => void) | undefined };
  const keeper = Keeper.open(source, {
    read: async () => s.disk,
    write: async (t) => { s.disk = t; s.writes++; s.onWrite?.(); },
  }, { held: () => s.held, onTaken: (c) => s.copies.push(...c), onBroken: (w) => (s.broken = w) });
  const agent = (change: (d: Doc) => Doc, from = s.disk) => { s.disk = serialize(change(parse(from))); };
  const file = () => parse(s.disk);
  return { s, keeper, agent, file };
}

describe('a canvas and its file', () => {
  it('writes nothing until something changes', async () => {
    const odd = '{"edges":[],"nodes":[]}';
    const { s, keeper } = setup(odd);
    await keeper.save();
    expect([s.disk, s.writes]).toEqual([odd, 0]);
    expect(keeper.output()).toBe(odd);
  });

  it('keeps an agent’s card written just before a save here', async () => {
    const { keeper, agent, file } = setup();
    keeper.doc = patchCard(keeper.doc, 'a', { x: 40 });
    agent((d) => addCard(d, NEW).doc);
    await keeper.save();
    expect(cards(file()).map((c) => [c.text, c.x])).toEqual([['first', 40], ['second', 200], ['from the agent', 0]]);
  });

  it('keeps a change written while the save here ran', async () => {
    const { s, keeper, agent, file } = setup();
    s.onWrite = () => { s.onWrite = undefined; agent((d) => addCard(d, NEW).doc); };
    keeper.doc = patchCard(keeper.doc, 'a', { x: 40 });
    await keeper.save();
    expect(cards(keeper.doc)).toHaveLength(3);
    expect(cards(file())).toHaveLength(3);
  });

  it('keeps an edit made here while the save ran', async () => {
    const { s, keeper, file } = setup();
    s.onWrite = () => { s.onWrite = undefined; keeper.doc = patchCard(keeper.doc, 'b', { x: 999 }); void keeper.save(); };
    keeper.doc = patchCard(keeper.doc, 'a', { x: 40 });
    await keeper.save();
    expect(cards(file()).map((c) => c.x)).toEqual([40, 999]);
  });

  it('an agent writes during a drag: the card stays in the hand and the write is kept', async () => {
    const { s, keeper, agent, file } = setup();
    s.held.set('a', 'first');
    keeper.doc = moveTo(keeper.doc, new Map([['a', { x: 10, y: 10 }]]));
    agent((d) => addCard(remove(d, 'a'), NEW).doc);
    keeper.take(s.disk);
    expect(cardOf(keeper.doc, 'a')).toMatchObject({ x: 10, y: 10 });
    keeper.doc = moveTo(keeper.doc, new Map([['a', { x: 70, y: 80 }]]));
    await keeper.save();
    expect(cardOf(file(), 'a')).toMatchObject({ x: 70, y: 80, text: 'first' });
    expect(cards(file()).some((c) => c.text === 'from the agent')).toBe(true);
  });

  it('an agent writes from an old copy during typing: the typed text stays, saved or not', async () => {
    const { s, keeper, agent, file } = setup();
    s.held.set('a', 'first');
    keeper.doc = patchCard(keeper.doc, 'a', { text: 'first and more' });
    await keeper.save();
    agent((d) => patchCard(d, 'b', { text: 'changed' }), START);
    keeper.take(s.disk);
    await keeper.save();
    expect(cards(file()).map((c) => c.text)).toEqual(['first and more', 'changed']);
    expect(s.copies).toEqual([]);
  });

  it('an agent writes in the card being typed in: both texts are kept', async () => {
    const { s, keeper, agent, file } = setup();
    s.held.set('a', 'first');
    keeper.doc = patchCard(keeper.doc, 'a', { text: 'mine' });
    agent((d) => patchCard(d, 'a', { text: 'theirs' }));
    keeper.take(s.disk);
    await keeper.save();
    expect(cards(file()).map((c) => c.text)).toEqual(['mine', 'second', 'theirs']);
    expect(s.copies).toHaveLength(1);
  });

  it('never writes over a file it cannot read, and carries on when it can again', async () => {
    const { s, keeper, agent, file } = setup();
    keeper.doc = patchCard(keeper.doc, 'a', { x: 40 });
    for (const half of ['{"nodes":[{"id"', '']) {
      s.disk = half;
      await keeper.save();
      expect([s.disk, s.writes, s.broken !== null]).toEqual([half, 0, true]);
    }
    agent((d) => addCard(d, NEW).doc, START);
    keeper.take(s.disk);
    expect(s.broken).toBeNull();
    await keeper.save();
    expect(cards(file()).map((c) => c.x)).toEqual([40, 200, 0]);
  });

  it('finishes a write the closing window cuts off, and leaves a file broken by others', () => {
    const sync = (s: { disk: string }) => ({ read: () => s.disk, write: (t: string) => { s.disk = t; } });
    const one = setup();
    one.keeper.doc = patchCard(one.keeper.doc, 'a', { x: 40 });
    one.agent((d) => addCard(d, NEW).doc);
    one.keeper.flush(sync(one.s));
    expect(cards(one.file()).map((c) => c.x)).toEqual([40, 200, 0]);

    const two = setup();
    two.keeper.doc = patchCard(two.keeper.doc, 'a', { x: 40 });
    two.s.disk = '{"nodes":[';
    two.keeper.flush(sync(two.s));
    expect(two.s.disk).toBe('{"nodes":[');
  });

  it('writes again over its own half write', async () => {
    let disk = START;
    let cut = (): void => {};
    const keeper = Keeper.open(START, { read: async () => disk, write: () => new Promise((_, stop) => { disk = ''; cut = () => stop(new Error('gone')); }) }, { held: () => new Map(), onTaken: () => {}, onBroken: () => {} });
    keeper.doc = patchCard(keeper.doc, 'a', { x: 40 });
    const saving = keeper.save().catch(() => {});
    while (disk) await Promise.resolve();
    keeper.flush({ read: () => disk, write: (t) => { disk = t; } });
    expect(cards(parse(disk))[0]!.x).toBe(40);
    cut();
    await saving;
  });

  it('does not open a broken file', () => {
    expect(() => setup('{"nodes":')).toThrow();
  });
});
