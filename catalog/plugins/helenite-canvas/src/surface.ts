// The drawn canvas: cards, groups and lines in the page. It is told what to draw and keeps the page the same as that,
// changing only what differs. What the pointer does to it is in gestures.ts.
import { Component, setIcon, setTooltip } from 'obsidian';
import { Body, type BodyHost } from './body';
import { cards, lines, text, type Card, type Doc, type Line, type Side } from './format';
import { SIDES, arrow, curve, grown, middle, nearestSide, overlaps, pathOf, seen, sidePoint, type Camera, type Curve, type Point, type Rect, type Size } from './geometry';
import { ICONS, colourOf, contentKey, nameOf, showsOf } from './kinds';

/** The top of a card, by which it is moved. It lies above the card's own box, where Obsidian puts a card's name, so the inside is as large as it is there. */
export const HEAD = 26;
/** Cards this near the edge of the tab are drawn already. */
const NEAR = 200;
/** A card out of sight this long is stopped: passing by does not restart an app. */
const LINGER = 1500;

const SVG = 'http://www.w3.org/2000/svg';
const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];

/** A card with its top; a group has none. */
export const faceOf = (c: Card): Rect => (c.type === 'group' ? c : { x: c.x, y: c.y - HEAD, width: c.width, height: c.height + HEAD });

interface Drawn {
  el: HTMLElement;
  head: HTMLElement;
  icon: HTMLElement;
  name: HTMLElement;
  body: HTMLElement;
  card: Card;
  key: string;
  shown: Body | null;
  gone: number;
}
interface DrawnLine { g: SVGGElement; hit: SVGPathElement; path: SVGPathElement; heads: SVGPathElement; label: HTMLElement | null }

export interface SurfaceHost extends BodyHost {
  appName(id: string): string;
  /** Cards that stay drawn wherever they are: in the hand, or being written in. */
  isHeld(id: string): boolean;
}

export class Surface extends Component {
  readonly el: HTMLElement;
  private world: HTMLElement;
  private svg: SVGSVGElement;
  private pulled: SVGPathElement;
  private drawn = new Map<string, Drawn>();
  private wires = new Map<string, DrawnLine>();
  private doc: Doc | null = null;
  private camera: Camera = { x: 0, y: 0, zoom: 1 };

  constructor(parent: HTMLElement, private host: SurfaceHost) {
    super();
    this.el = parent.createDiv({ cls: 'hcanvas-surface', attr: { tabindex: '0', role: 'group', 'aria-label': 'Canvas' } });
    this.world = this.el.createDiv({ cls: 'hcanvas-world' });
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.classList.add('hcanvas-lines');
    this.pulled = document.createElementNS(SVG, 'path');
    this.pulled.classList.add('hcanvas-pulled');
    this.svg.append(this.pulled);
    this.world.append(this.svg);
  }

  onunload(): void {
    for (const d of this.drawn.values()) window.clearTimeout(d.gone);
    this.el.remove();
  }

  size(): Size {
    return { width: this.el.clientWidth, height: this.el.clientHeight };
  }

  bodyOf(id: string): HTMLElement | null {
    return this.drawn.get(id)?.body ?? null;
  }

  look(camera: Camera): void {
    this.camera = camera;
    this.el.style.setProperty('--hcanvas-zoom', String(camera.zoom));
    this.el.style.setProperty('--hcanvas-x', `${camera.x}px`);
    this.el.style.setProperty('--hcanvas-y', `${camera.y}px`);
    this.cull();
  }

  draw(doc: Doc, selected: string | null): void {
    this.doc = doc;
    const all = cards(doc);
    const ids = new Set(all.map((c) => c.id));
    for (const [id, d] of this.drawn) if (!ids.has(id)) this.drop(id, d);
    all.forEach((card, i) => this.drawCard(card, card.type === 'group' ? i : all.length + 1 + i, card.id === selected));
    this.svg.style.zIndex = String(all.length);
    this.drawLines(doc, new Map(all.map((c) => [c.id, c])), selected);
    this.cull();
  }

  /** Names again, for an app that was renamed. */
  drawNames(): void {
    for (const d of this.drawn.values()) this.drawName(d);
  }

  private drop(id: string, d: Drawn): void {
    this.hide(d);
    d.el.remove();
    this.drawn.delete(id);
  }

  private drawCard(card: Card, z: number, selected: boolean): void {
    let d = this.drawn.get(card.id);
    if (d && (d.card.type === 'group') !== (card.type === 'group')) {
      this.drop(card.id, d);
      d = undefined;
    }
    if (!d) this.drawn.set(card.id, (d = this.make(card)));
    const f = faceOf(card);
    Object.assign(d.el.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.width}px`, height: `${f.height}px`, zIndex: String(z) });
    d.el.toggleClass('is-selected', selected);
    const colour = colourOf(card);
    d.el.toggleClass('is-coloured', !!colour);
    d.el.style.setProperty('--hcanvas-colour', colour || null);
    const changed = d.card !== card;
    const key = contentKey(card);
    d.card = card;
    if (changed || !d.name.textContent) this.drawName(d);
    if (key !== d.key) {
      d.key = key;
      if (d.shown) this.show(d);
    }
  }

  private make(card: Card): Drawn {
    const group = card.type === 'group';
    const el = this.world.createDiv({ cls: group ? 'hcanvas-group' : 'hcanvas-card', attr: { 'data-card': card.id } });
    const face = group ? el : el.createDiv({ cls: 'hcanvas-face' });
    const head = face.createDiv({ cls: 'hcanvas-head', attr: { 'data-grip': 'move' } });
    const icon = head.createSpan({ cls: 'hcanvas-icon' });
    const name = head.createSpan({ cls: 'hcanvas-name' });
    const body = face.createDiv({ cls: 'hcanvas-body' });
    for (const e of EDGES) el.createDiv({ cls: `hcanvas-edge is-${e}`, attr: { 'data-grip': e } });
    for (const s of SIDES) el.createDiv({ cls: `hcanvas-dot is-${s}`, attr: { 'data-grip': 'line', 'data-side': s } });
    return { el, head, icon, name, body, card, key: contentKey(card), shown: null, gone: 0 };
  }

  private drawName(d: Drawn): void {
    if (d.card.type === 'group') {
      const label = text(d.card, 'label') || 'Group';
      d.name.setText(label);
      setTooltip(d.head, label);
      const picture = this.host.app.vault.getAbstractFileByPath(text(d.card, 'background'));
      const url = picture && 'extension' in picture ? this.host.app.vault.getResourcePath(picture as never) : '';
      d.body.style.backgroundImage = url ? `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")` : '';
      d.body.dataset.fit = text(d.card, 'backgroundStyle') || 'cover';
      return;
    }
    const shows = showsOf(d.card);
    const name = nameOf(d.card, (id) => this.host.appName(id));
    d.el.toggleClass('is-app', shows === 'app');
    d.el.dataset.shows = shows;
    setIcon(d.icon, ICONS[shows]);
    d.name.setText(name);
    setTooltip(d.head, name);
  }

  private show(d: Drawn): void {
    if (d.shown) this.removeChild(d.shown);
    d.shown = this.addChild(new Body(this.host, d.body, d.card));
  }

  private hide(d: Drawn): void {
    window.clearTimeout(d.gone);
    d.gone = 0;
    if (d.shown) this.removeChild(d.shown);
    d.shown = null;
  }

  /** Draws the inside of the cards in sight, and stops the ones that have been out of it for a while. */
  private cull(): void {
    const size = this.size();
    // A tab in the background has no size. What it shows goes on running, as in any other tab.
    if (!size.width || !size.height) return;
    const view = grown(seen(this.camera, size), NEAR / this.camera.zoom);
    for (const d of this.drawn.values()) {
      if (d.card.type === 'group') continue;
      if (this.host.isHeld(d.card.id) || overlaps(view, faceOf(d.card))) {
        window.clearTimeout(d.gone);
        d.gone = 0;
        if (!d.shown) this.show(d);
      } else if (d.shown && !d.gone) {
        d.gone = window.setTimeout(() => this.hide(d), LINGER);
      }
    }
  }

  // Lines

  private drawLines(doc: Doc, at: ReadonlyMap<string, Card>, selected: string | null): void {
    const left = new Set(this.wires.keys());
    for (const line of lines(doc)) {
      const [from, to] = [at.get(line.fromNode), at.get(line.toNode)];
      if (!from || !to) continue;
      left.delete(line.id);
      let w = this.wires.get(line.id);
      if (!w) this.wires.set(line.id, (w = this.makeLine(line)));
      const { c, start, end } = shapeOf(line, faceOf(from), faceOf(to));
      const d = pathOf(c);
      w.path.setAttribute('d', d);
      w.hit.setAttribute('d', d);
      w.heads.setAttribute('d', [line.fromEnd === 'arrow' ? arrow(c.from, start) : '', line.toEnd === 'none' ? '' : arrow(c.to, end)].join(''));
      w.g.classList.toggle('is-selected', line.id === selected);
      const colour = colourOf(line);
      w.g.style.setProperty('--hcanvas-colour', colour || null);
      w.g.classList.toggle('is-coloured', !!colour);
      this.drawLabel(w, line, c, at.size);
    }
    for (const id of left) {
      this.wires.get(id)!.g.remove();
      this.wires.get(id)!.label?.remove();
      this.wires.delete(id);
    }
  }

  private makeLine(line: Line): DrawnLine {
    const g = document.createElementNS(SVG, 'g');
    g.classList.add('hcanvas-line');
    const make = (cls: string): SVGPathElement => {
      const p = document.createElementNS(SVG, 'path');
      p.classList.add(cls);
      g.append(p);
      return p;
    };
    const w = { g, hit: make('hcanvas-hit'), path: make('hcanvas-path'), heads: make('hcanvas-arrow'), label: null };
    w.hit.dataset.line = line.id;
    this.svg.append(g);
    return w;
  }

  private drawLabel(w: DrawnLine, line: Line, c: Curve, z: number): void {
    const label = text(line, 'label');
    if (!label) {
      w.label?.remove();
      w.label = null;
      return;
    }
    w.label ??= this.world.createDiv({ cls: 'hcanvas-label', attr: { 'data-line': line.id } });
    if (w.label.textContent !== label) w.label.setText(label);
    const m = middle(c);
    Object.assign(w.label.style, { left: `${m.x}px`, top: `${m.y}px`, zIndex: String(z) });
  }

  /** The line being pulled out of a card, to the pointer or to the side it would end at. */
  pull(from: { id: string; side: Side } | null, to?: Point, target?: { id: string; side: Side } | null): void {
    const card = from && this.drawn.get(from.id)?.card;
    this.pulled.setAttribute('d', '');
    for (const [id, d] of this.drawn) d.el.toggleClass('is-target', target?.id === id);
    if (!from || !card || !to) return;
    const start = sidePoint(faceOf(card), from.side);
    const over = target && this.drawn.get(target.id)?.card;
    const end = over ? sidePoint(faceOf(over), target.side) : to;
    const side = over ? target.side : nearestSide({ ...end, width: 0, height: 0 }, start);
    this.pulled.setAttribute('d', pathOf(over ? curve(start, from.side, end, side) : { from: start, a: start, b: end, to: end }));
  }

  /** The topmost card at a point of the canvas; a group only when nothing lies on it there. */
  cardAt(p: Point, not?: string): Card | null {
    const hit = cards(this.doc ?? { rest: {}, nodes: [], edges: [] }).filter((c) => c.id !== not && overlaps(faceOf(c), { ...p, width: 0.01, height: 0.01 }));
    return hit.filter((c) => c.type !== 'group').pop() ?? hit.pop() ?? null;
  }
}

const isSide = (v: unknown): v is Side => SIDES.includes(v as Side);

/** A line whose file does not say which sides it joins takes the ones that face each other. */
function shapeOf(line: Line, from: Rect, to: Rect): { c: Curve; start: Side; end: Side } {
  const centre = (r: Rect): Point => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const start = isSide(line.fromSide) ? line.fromSide : nearestSide(from, centre(to));
  const end = isSide(line.toSide) ? line.toSide : nearestSide(to, centre(from));
  return { c: curve(sidePoint(from, start), start, sidePoint(to, end), end), start, end };
}
