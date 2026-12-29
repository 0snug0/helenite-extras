// Where the dots go. A layout settles once; after that only new dots, and what is near them, move.
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { neighbours, type Graph } from './graph';

export type Point = [x: number, y: number];
export type Places = Map<string, Point>;

interface Node extends SimulationNodeDatum {
  r: number;
}

/** How long the window waits for the layout at a time, in ms. */
const SLICE_MS = 8;
export const TICKS = 300;
/** With this share of the dots new, there is no shape to keep. */
const MOSTLY_NEW = 0.4;
/** A dot this close to a new one may move aside for it. */
const NEAR = 90;

/** Radius of a dot in the map's own units, which are pixels at zoom 1. */
export const radius = (d: { kind: string; big: boolean }): number => (d.big ? 12 : d.kind === 'ticket' ? 7 : 5);

const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** The dots in an order that keeps joined ones together, so the layout starts less tangled. */
function walk(near: number[][]): number[] {
  const order: number[] = [];
  const seen = new Set<number>();
  const starts = near.map((_, i) => i).sort((a, b) => near[b]!.length - near[a]!.length || a - b);
  for (const s of starts) {
    if (seen.has(s)) continue;
    seen.add(s);
    const from = order.push(s) - 1;
    for (let i = from; i < order.length; i++) for (const n of near[order[i]!]!) if (!seen.has(n)) seen.add(n) && order.push(n);
  }
  return order;
}

/**
 * A place for every dot of `g`. `before` holds the places from last time: those stay, but for dots right beside a new
 * one. It works in short slices, so the window never freezes. Null when `stopped` said so half way.
 */
export async function settle(g: Graph, before: Places, stopped: () => boolean = () => false, pause = breathe): Promise<Places | null> {
  const out: Places = new Map();
  const fresh = g.dots.flatMap((d, i) => (before.has(d.key) ? [] : [i]));
  if (!fresh.length) {
    for (const d of g.dots) out.set(d.key, before.get(d.key)!);
    return out;
  }
  const near = neighbours(g);
  const whole = fresh.length > g.dots.length * MOSTLY_NEW;
  const nodes: Node[] = g.dots.map((d) => ({ r: radius(d) }));
  if (whole) {
    walk(near).forEach((i, n) => {
      const angle = n * Math.PI * (3 - Math.sqrt(5));
      const far = 14 * Math.sqrt(0.5 + n);
      Object.assign(nodes[i]!, { x: far * Math.cos(angle), y: far * Math.sin(angle) });
    });
  } else placeNew(g, before, fresh, near, nodes);

  const sim = forceSimulation(nodes)
    .stop()
    .force('charge', forceManyBody<Node>().strength((n) => -14 * n.r).distanceMax(600))
    .force('link', forceLink<Node, { source: number; target: number }>(g.links.map(([source, target]) => ({ source, target }))).distance((l) => 26 + (l.source as unknown as Node).r + (l.target as unknown as Node).r))
    .force('collide', forceCollide<Node>((n) => n.r + 3))
    .force('x', forceX<Node>().strength(0.05))
    .force('y', forceY<Node>().strength(0.05));
  if (!whole) sim.alpha(0.3);
  const ticks = whole ? TICKS : 80;
  let until = performance.now() + SLICE_MS;
  for (let i = 0; i < ticks; i++) {
    sim.tick();
    if (performance.now() < until) continue;
    await pause();
    if (stopped()) return null;
    until = performance.now() + SLICE_MS;
  }
  g.dots.forEach((d, i) => out.set(d.key, [Math.round(nodes[i]!.x!), Math.round(nodes[i]!.y!)]));
  return out;
}

/** New dots start beside what they are joined to, and everything that is not near one is pinned. */
function placeNew(g: Graph, before: Places, fresh: number[], near: number[][], nodes: Node[]): void {
  const isNew = new Set(fresh);
  g.dots.forEach((d, i) => {
    const p = before.get(d.key);
    if (p) Object.assign(nodes[i]!, { x: p[0], y: p[1], fx: p[0], fy: p[1] });
  });
  // Again and again, as a new dot may hang on another new one.
  for (let left = fresh; left.length; ) {
    const waiting: number[] = [];
    for (const i of left) {
      const placed = near[i]!.filter((n) => nodes[n]!.x !== undefined);
      if (!placed.length) {
        waiting.push(i);
        continue;
      }
      const mean = (k: 'x' | 'y'): number => placed.reduce((s, n) => s + nodes[n]![k]!, 0) / placed.length;
      Object.assign(nodes[i]!, { x: mean('x') + 20 * Math.cos(i), y: mean('y') + 20 * Math.sin(i) });
    }
    if (waiting.length === left.length) {
      // Joined to nothing that has a place: it goes to the edge.
      const edge = nodes.reduce((m, n) => Math.max(m, Math.hypot(n.x ?? 0, n.y ?? 0)), 0) + 50;
      const i = waiting.shift()!;
      Object.assign(nodes[i]!, { x: edge * Math.cos(i), y: edge * Math.sin(i) });
    }
    left = waiting;
  }
  nodes.forEach((n, i) => {
    if (isNew.has(i)) return;
    if (fresh.some((f) => Math.hypot(nodes[f]!.x! - n.x!, nodes[f]!.y! - n.y!) < NEAR)) n.fx = n.fy = undefined;
  });
}
