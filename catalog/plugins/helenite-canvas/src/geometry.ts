// Where things are: rectangles on the canvas, the camera over it, and the shape of a line. Plain sums, no page.
import type { Side } from './format';

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export interface Rect extends Point, Size {}

export const MIN_ZOOM = 0.08;
export const MAX_ZOOM = 4;
/** Fitting one small card does not blow it up. */
const FIT_MAX = 1;
const MARGIN = 28;
/** A card cannot be made smaller than its top and a line of text. */
export const LEAST: Size = { width: 80, height: 60 };

export const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left'];

export const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
export const contains = (a: Rect, b: Rect): boolean => b.x >= a.x && b.y >= a.y && b.x + b.width <= a.x + a.width && b.y + b.height <= a.y + a.height;
export const grown = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, width: r.width + 2 * by, height: r.height + 2 * by });

export function bounds(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, width: Math.max(...rects.map((r) => r.x + r.width)) - x, height: Math.max(...rects.map((r) => r.y + r.height)) - y };
}

/** Pan and zoom: `x` and `y` are where the canvas's own zero lies in the tab, in pixels. */
export interface Camera extends Point { zoom: number }

export const toCanvas = (c: Camera, p: Point): Point => ({ x: (p.x - c.x) / c.zoom, y: (p.y - c.y) / c.zoom });
export const seen = (c: Camera, size: Size): Rect => ({ ...toCanvas(c, { x: 0, y: 0 }), width: size.width / c.zoom, height: size.height / c.zoom });

export function zoomAt(c: Camera, at: Point, by: number): Camera {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, c.zoom * by));
  const k = zoom / c.zoom;
  return { x: at.x - (at.x - c.x) * k, y: at.y - (at.y - c.y) * k, zoom };
}

/** Everything in the tab at once, below the bar of `top` pixels. */
export function fit(rects: readonly Rect[], size: Size, top = 0): Camera {
  const all = bounds(rects);
  if (!all || !size.width || !size.height) return { x: size.width / 2, y: size.height / 2, zoom: 1 };
  const room = (px: number, units: number): number => Math.max(1, px - 2 * MARGIN) / Math.max(1, units);
  const zoom = Math.max(MIN_ZOOM, Math.min(FIT_MAX, room(size.width, all.width), room(size.height - top, all.height)));
  return { x: size.width / 2 - (all.x + all.width / 2) * zoom, y: top + (size.height - top) / 2 - (all.y + all.height / 2) * zoom, zoom };
}

export function sidePoint(r: Rect, side: Side): Point {
  if (side === 'top') return { x: r.x + r.width / 2, y: r.y };
  if (side === 'bottom') return { x: r.x + r.width / 2, y: r.y + r.height };
  if (side === 'left') return { x: r.x, y: r.y + r.height / 2 };
  return { x: r.x + r.width, y: r.y + r.height / 2 };
}

/** The side of a card nearest a point. */
export function nearestSide(r: Rect, p: Point): Side {
  const far = (s: Side): number => { const q = sidePoint(r, s); return Math.hypot(q.x - p.x, q.y - p.y); };
  return SIDES.reduce((best, s) => (far(s) < far(best) ? s : best));
}

const OUT: Record<Side, Point> = { top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export interface Curve { from: Point; a: Point; b: Point; to: Point }

/** A line leaves and arrives straight out of the side, and bends in between. */
export function curve(from: Point, fromSide: Side, to: Point, toSide: Side): Curve {
  const pull = Math.max(30, Math.min(160, Math.hypot(to.x - from.x, to.y - from.y) / 2));
  const out = (p: Point, s: Side): Point => ({ x: p.x + OUT[s].x * pull, y: p.y + OUT[s].y * pull });
  return { from, a: out(from, fromSide), b: out(to, toSide), to };
}

export const pathOf = (c: Curve): string => `M${c.from.x} ${c.from.y}C${c.a.x} ${c.a.y} ${c.b.x} ${c.b.y} ${c.to.x} ${c.to.y}`;
export const middle = (c: Curve): Point => ({ x: (c.from.x + 3 * c.a.x + 3 * c.b.x + c.to.x) / 8, y: (c.from.y + 3 * c.a.y + 3 * c.b.y + c.to.y) / 8 });

/** The head of an arrow that points into a side. */
export function arrow(at: Point, side: Side, size = 9): string {
  const o = OUT[side];
  const back = { x: at.x + o.x * size, y: at.y + o.y * size };
  const w = size * 0.55;
  return `M${at.x} ${at.y}L${back.x + o.y * w} ${back.y + o.x * w}L${back.x - o.y * w} ${back.y - o.x * w}Z`;
}

/** Which edges a resize pulls: any of `n`, `e`, `s`, `w`, such as `se`. */
export function resize(r: Rect, edges: string, dx: number, dy: number, least: Size = LEAST): Rect {
  let { x, y, width, height } = r;
  if (edges.includes('e')) width = Math.max(least.width, r.width + dx);
  if (edges.includes('s')) height = Math.max(least.height, r.height + dy);
  if (edges.includes('w')) { width = Math.max(least.width, r.width - dx); x = r.x + r.width - width; }
  if (edges.includes('n')) { height = Math.max(least.height, r.height - dy); y = r.y + r.height - height; }
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

/** A free place for a new card: around `at`, moved step by step until it covers no other. */
export function freePlace(at: Point, size: Size, taken: readonly Rect[]): Point {
  const x = Math.round(at.x - size.width / 2);
  const y = Math.round(at.y - size.height / 2);
  const step = 40;
  for (let ring = 0; ring < 40; ring++) {
    const spots = ring === 0 ? [[0, 0]] : [[ring, 0], [0, ring], [-ring, 0], [0, -ring], [ring, ring], [-ring, ring], [ring, -ring], [-ring, -ring]];
    for (const [i, j] of spots) {
      const spot = { x: x + i! * step, y: y + j! * step };
      if (!taken.some((r) => overlaps(grown({ ...spot, ...size }, step / 2), r))) return spot;
    }
  }
  return { x, y };
}
