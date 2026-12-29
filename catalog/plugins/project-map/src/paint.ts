// Draws the map on its canvas, in the theme's colours.
import type { AgentStatus } from './running';
import type { Camera, Size } from './camera';
import type { Dot, Graph } from './graph';
import { radius, type Point } from './layout';

const COLOURS = {
  done: '--color-green',
  working: '--color-blue',
  needs: '--color-orange',
  backlog: '--text-faint',
  muted: '--text-muted',
  text: '--text-normal',
  line: '--text-faint',
} as const;

export type Palette = Record<keyof typeof COLOURS | 'back', string> & { font: string; fontPx: number };

/** The theme's colours as plain ones: a canvas cannot read a CSS variable, or the `calc()` a theme may have in it. */
export function readPalette(canvas: HTMLCanvasElement): Palette {
  const view = canvas.ownerDocument.defaultView!;
  const probe = canvas.parentElement!.createDiv();
  const colour = (name: string): string => {
    probe.style.color = `var(${name})`;
    return view.getComputedStyle(probe).color;
  };
  const colours = Object.fromEntries(Object.entries(COLOURS).map(([k, name]) => [k, colour(name)])) as Record<keyof typeof COLOURS, string>;
  probe.remove();
  const style = view.getComputedStyle(canvas);
  return {
    ...colours,
    // The map lies on whatever is behind it: a tab and a side panel differ.
    back: behind(canvas, view),
    fontPx: parseFloat(style.fontSize) || 12,
    font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
  };
}

function behind(from: HTMLElement, view: Window): string {
  for (let el: HTMLElement | null = from; el; el = el.parentElement) {
    const c = view.getComputedStyle(el).backgroundColor;
    if (c && c !== 'transparent' && !/,\s*0\)$|\/\s*0\)$/.test(c)) return c;
  }
  return 'Canvas';
}

/** A ticket's colour, by its status. */
export function toneOf(status: string): 'done' | 'working' | 'needs' | 'backlog' {
  if (status === 'done') return 'done';
  if (status === 'review') return 'needs';
  return ['preparing', 'doing', 'testing'].includes(status) ? 'working' : 'backlog';
}

export interface Scene {
  graph: Graph;
  places: readonly Point[];
  /** Whether each dot is on the map now. */
  shown: readonly boolean[];
  /** Each ticket's status now, or on the day of the replay. */
  status(d: Dot): string;
  /** How a session stands. Undefined while replaying. */
  live(d: Dot): AgentStatus | undefined;
  /** The picked dot and the ones it is joined to; the others are dimmed. */
  lit: ReadonlySet<number> | null;
  pick: number;
  /** A narrow pane names an initiative by its id only. */
  narrow: boolean;
}

const DIM = 0.12;
const LINE = 0.5;
const LABEL_MAX = 32;
/** With more initiatives than this in view, each is named by its id only, until you zoom in. */
const NAMES_MAX = 14;

export function paint(ctx: CanvasRenderingContext2D, size: Size, cam: Camera, p: Palette, s: Scene): void {
  ctx.clearRect(0, 0, size.w, size.h);
  const at = s.places.map((q) => cam.toScreen(q));
  const { dots, links } = s.graph;
  const inView = ([x, y]: Point, r: number): boolean => x > -r && y > -r && x < size.w + r && y < size.h + r;

  ctx.lineWidth = Math.max(0.5, Math.min(1.2, cam.zoom * 1.6));
  for (const bright of s.lit ? [false, true] : [true]) {
    ctx.globalAlpha = !bright ? DIM * LINE : s.lit ? 1 : LINE;
    ctx.strokeStyle = s.lit && bright ? p.muted : p.line;
    ctx.beginPath();
    for (const [a, b] of links) {
      if (!s.shown[a] || !s.shown[b] || (s.lit && (a === s.pick || b === s.pick) !== bright)) continue;
      ctx.moveTo(...at[a]!);
      ctx.lineTo(...at[b]!);
    }
    ctx.stroke();
  }

  dots.forEach((d, i) => {
    const r = cam.dot(radius(d));
    if (!s.shown[i] || !inView(at[i]!, r + 2)) return;
    const [x, y] = at[i]!;
    ctx.globalAlpha = s.lit && !s.lit.has(i) ? DIM : 1;
    ctx.beginPath();
    if (d.kind === 'note') {
      ctx.roundRect(x - r, y - r, 2 * r, 2 * r, r * 0.4);
      ctx.fillStyle = p.muted;
      ctx.fill();
      return;
    }
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    if (d.kind === 'ticket') {
      ctx.fillStyle = p[toneOf(s.status(d))];
      ctx.fill();
      return;
    }
    const live = s.live(d);
    ctx.fillStyle = p.back;
    ctx.fill();
    ctx.lineWidth = Math.max(1, Math.min(2, r * 0.4));
    ctx.strokeStyle = live === 'busy' ? p.working : live === 'waiting' ? p.needs : p.muted;
    ctx.stroke();
  });
  labels(ctx, size, cam, p, s, at, inView);
  ctx.globalAlpha = 1;
}

/** The initiatives' names, the picked one first; a name that would cover another is left out until you zoom in. */
function labels(ctx: CanvasRenderingContext2D, size: Size, cam: Camera, p: Palette, s: Scene, at: Point[], inView: (q: Point, r: number) => boolean): void {
  const named = s.graph.dots.flatMap((d, i) => (d.big && s.shown[i] && inView(at[i]!, 0) ? [i] : []));
  named.sort((a, b) => Number(b === s.pick) - Number(a === s.pick) || s.graph.dots[b]!.links - s.graph.dots[a]!.links);
  const taken: [number, number, number][] = [];
  ctx.font = p.font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = p.back;
  ctx.fillStyle = p.text;
  for (const i of named) {
    const d = s.graph.dots[i]!;
    const full = s.narrow || named.length > NAMES_MAX ? d.ticket!.id : d.title;
    const text = full.length > LABEL_MAX ? `${full.slice(0, LABEL_MAX - 1).trimEnd()}…` : full;
    const half = ctx.measureText(text).width / 2;
    const r = cam.dot(radius(d));
    const x = Math.max(half + 4, Math.min(size.w - half - 4, at[i]![0]));
    // Under the dot, or over it at the bottom edge.
    const under = at[i]![1] + r + 4;
    const y = under + p.fontPx > size.h - 4 ? at[i]![1] - r - 4 - p.fontPx : under;
    if (taken.some(([tx, ty, th]) => Math.abs(tx - x) < th + half + 6 && Math.abs(ty - y) < p.fontPx + 4)) continue;
    taken.push([x, y, half]);
    ctx.globalAlpha = s.lit && !s.lit.has(i) ? DIM : 1;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
}

const PULSE_MS = 1800;

/** The ring that grows out of a working session. `now` null draws it still, for people who asked for less motion. */
export function paintPulse(ctx: CanvasRenderingContext2D, cam: Camera, p: Palette, s: Scene, now: number | null): void {
  const t = now === null ? 0.35 : (now % PULSE_MS) / PULSE_MS;
  ctx.strokeStyle = p.working;
  ctx.lineWidth = 2;
  for (const i of working(s)) {
    const [x, y] = cam.toScreen(s.places[i]!);
    ctx.globalAlpha = 0.9 * (1 - t) * (s.lit && !s.lit.has(i) ? DIM : 1);
    ctx.beginPath();
    ctx.arc(x, y, cam.dot(8) * (1 + 1.4 * (1 - (1 - t) ** 2)), 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export const working = (s: Scene): number[] => s.graph.dots.flatMap((d, i) => (s.shown[i] && d.kind === 'session' && s.live(d) === 'busy' ? [i] : []));

/** The dot at a point of the canvas, the nearest first. */
export function hit(cam: Camera, s: Scene, [x, y]: Point): number {
  let best = -1;
  let least = Infinity;
  s.graph.dots.forEach((d, i) => {
    if (!s.shown[i]) return;
    const [dx, dy] = cam.toScreen(s.places[i]!);
    const far = Math.hypot(dx - x, dy - y) - cam.dot(radius(d));
    if (far < 5 && far < least) [best, least] = [i, far];
  });
  return best;
}
