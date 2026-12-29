import { describe, expect, it } from 'vitest';
import type { Dot, Graph } from '../src/graph';
import { settle, type Places } from '../src/layout';

const dot = (i: number, big = false): Dot => ({ key: `ticket:A-${i}`, kind: i % 3 ? 'ticket' : 'session', title: `A-${i}`, at: 1, big, links: 1 });

/** Initiatives of 20 dots each, each dot joined to its own and now and then to the dot before. */
function sample(n: number): Graph {
  const dots = Array.from({ length: n }, (_, i) => dot(i, i % 20 === 0));
  const links: [number, number][] = [];
  for (let i = 1; i < n; i++) {
    links.push([i % 20 === 0 ? i - 20 : i - (i % 20), i]);
    if (i % 5 === 0 && i % 20 !== 1 && i % 20 !== 0) links.push([i - 1, i]);
  }
  return { dots, links };
}
const far = (a: Places, b: Places, key: string): number => Math.hypot(a.get(key)![0] - b.get(key)![0], a.get(key)![1] - b.get(key)![1]);

describe('settle', () => {
  it('lays out 1,000 dots in short slices, with no two on one spot', async () => {
    const g = sample(1000);
    let longest = 0;
    let slices = 0;
    let from = performance.now();
    const places = await settle(g, new Map(), () => false, async () => {
      longest = Math.max(longest, performance.now() - from);
      slices++;
      await new Promise((r) => setTimeout(r, 0));
      from = performance.now();
    });
    expect(places!.size).toBe(1000);
    expect(new Set([...places!.values()].map(String)).size).toBe(1000);
    expect(slices).toBeGreaterThan(5);
    // The window waits for one slice at a time. Wide of the real figure (about 10 ms), as test machines are slow.
    expect(longest).toBeLessThan(150);
  });

  it('gives the same map each time, and stands still when nothing is new', async () => {
    const g = sample(60);
    const a = (await settle(g, new Map()))!;
    expect([...(await settle(g, new Map()))!]).toEqual([...a]);
    expect([...(await settle({ dots: g.dots.slice(1), links: [] }, a))!]).toEqual([...a].slice(1));
  });

  it('moves only what is near a new dot', async () => {
    const g = sample(200);
    const before = (await settle(g, new Map()))!;
    const more: Graph = { dots: [...g.dots, dot(200)], links: [...g.links, [40, 200]] };
    const after = (await settle(more, before))!;
    const moved = g.dots.filter((d) => far(before, after, d.key) > 1);
    expect(moved.length).toBeLessThan(60);
    const home = before.get('ticket:A-40')!;
    for (const d of moved) expect(Math.hypot(before.get(d.key)![0] - home[0], before.get(d.key)![1] - home[1])).toBeLessThan(130);
    const at = after.get('ticket:A-200')!;
    expect(Math.hypot(at[0] - home[0], at[1] - home[1])).toBeLessThan(160);
  });

  it('places new dots that hang on each other, and ones joined to nothing placed', async () => {
    const g = sample(20);
    const before = (await settle(g, new Map()))!;
    const dots = [...g.dots, dot(20), dot(21), dot(22), dot(23)];
    const after = (await settle({ dots, links: [...g.links, [3, 21], [21, 20], [22, 23]] }, before))!;
    for (const d of dots) expect(after.get(d.key)!.every(Number.isFinite)).toBe(true);
  });

  it('stops when a newer layout took over', async () => {
    expect(await settle(sample(1000), new Map(), () => true)).toBeNull();
  });
});
