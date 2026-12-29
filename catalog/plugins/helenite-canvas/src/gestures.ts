// What the pointer, the trackpad and a drag from elsewhere do to the canvas.
import { Component } from 'obsidian';
import type { Side } from './format';
import { nearestSide, resize, type Camera, type Point, type Rect } from './geometry';
import { faceOf, type Surface } from './surface';

export interface Target {
  camera(): Camera;
  /** Where a point of the window lies on the canvas. */
  point(e: { clientX: number; clientY: number }): Point;
  rect(id: string): Rect | null;
  canEdit(): boolean;
  pan(dx: number, dy: number): void;
  zoom(at: Point, by: number): void;
  select(id: string | null): void;
  /** Cards were picked up; `move` follows, then `drop`, which puts them back when it is told to. */
  grab(id: string, edges: string | null): string[];
  move(places: Map<string, Partial<Rect>>): void;
  drop(cancelled: boolean): void;
  join(from: { id: string; side: Side }, to: { id: string; side: Side }): void;
  /** A double click: on the card's top, or inside it. */
  open(id: string, inside: boolean): void;
  dropFiles(e: DragEvent, at: Point): void;
  menu(e: MouseEvent, id: string | null): void;
}

/** Pointer travel, in pixels, that makes a press a drag. */
const TRAVEL = 3;
/** Wheel events closer together than this are one gesture. */
const GESTURE = 180;

interface Press {
  move(e: PointerEvent): void;
  end(cancelled: boolean): void;
}

export class Gestures extends Component {
  private press: Press | null = null;
  private wheelEnd = 0;
  private wheeling: 'canvas' | 'card' | null = null;

  constructor(private surface: Surface, private to: Target) {
    super();
  }

  onload(): void {
    const el = this.surface.el;
    this.registerDomEvent(el, 'pointerdown', (e) => this.down(e));
    this.registerDomEvent(el, 'pointermove', (e) => this.press?.move(e));
    this.registerDomEvent(el, 'pointerup', () => this.finish(false));
    this.registerDomEvent(el, 'pointercancel', () => this.finish(true));
    this.registerDomEvent(el, 'dblclick', (e) => this.twice(e));
    this.registerDomEvent(el, 'contextmenu', (e) => this.menu(e));
    this.registerDomEvent(el, 'wheel', (e) => this.wheel(e), { passive: false });
    // A drag from the file list crosses app cards on its way: from its start, their frames let it through.
    const doc = el.ownerDocument;
    this.registerDomEvent(doc, 'dragstart', () => this.through('is-dropping', true), true);
    this.registerDomEvent(doc, 'dragend', () => this.through('is-dropping', false), true);
    this.registerDomEvent(doc, 'drop', () => this.through('is-dropping', false), true);
    this.registerDomEvent(el, 'dragover', (e) => {
      if (!this.to.canEdit() || (e.target as HTMLElement).closest('textarea')) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'move' ? 'move' : 'copy';
    });
    this.registerDomEvent(el, 'drop', (e) => {
      if (!this.to.canEdit() || (e.target as HTMLElement).closest('textarea')) return;
      e.preventDefault();
      this.to.dropFiles(e, this.to.point(e));
    });
  }

  onunload(): void {
    this.finish(true);
    window.clearTimeout(this.wheelEnd);
  }

  /** Ends a drag and puts everything back. Whether there was one. */
  cancel(): boolean {
    const was = !!this.press;
    this.finish(true);
    return was;
  }

  /** While something moves, the frames of apps let the pointer through, or a drag over one would lose it. */
  private through(cls: string, on: boolean): void {
    this.surface.el.toggleClass(cls, on);
  }

  private finish(cancelled: boolean): void {
    const press = this.press;
    if (!press) return;
    this.press = null;
    this.through('is-busy', false);
    press.end(cancelled);
  }

  private down(e: PointerEvent): void {
    if (this.press || (e.button !== 0 && e.button !== 1)) return;
    const at = e.target as HTMLElement;
    const cardEl = at.closest<HTMLElement>('[data-card]');
    const id = cardEl?.dataset.card ?? null;
    const grip = at.closest<HTMLElement>('[data-grip]');
    const line = at.closest<HTMLElement | SVGElement>('[data-line]')?.dataset.line;
    if (e.button === 0) {
      this.to.select(id ?? line ?? null);
      // The inside of a card is live: the press belongs to what is there.
      if (at.closest('.hcanvas-body') && !cardEl?.hasClass('hcanvas-group')) return;
      if (line) return;
    }
    if (e.button === 1 || !id || !grip) this.press = this.panning(e);
    else if (!this.to.canEdit()) return;
    else if (grip.dataset.grip === 'line') this.press = this.pulling(id, grip.dataset.side as Side);
    else this.press = this.moving(e, id, grip.dataset.grip!);
    if (!this.press) return;
    e.preventDefault();
    this.surface.el.focus({ preventScroll: true });
    this.surface.el.setPointerCapture(e.pointerId);
    this.through('is-busy', true);
  }

  private panning(e: PointerEvent): Press {
    let last = { x: e.clientX, y: e.clientY };
    return {
      move: (m) => {
        this.to.pan(m.clientX - last.x, m.clientY - last.y);
        last = { x: m.clientX, y: m.clientY };
      },
      end: () => {},
    };
  }

  /** Moves a card, or a group with what lies in it, or pulls an edge. */
  private moving(e: PointerEvent, id: string, grip: string): Press | null {
    const start = this.to.point(e);
    const press = { x: e.clientX, y: e.clientY };
    const edges = grip === 'move' ? null : grip;
    let from: Map<string, Rect> | null = null;
    return {
      move: (m) => {
        if (!from) {
          if (Math.hypot(m.clientX - press.x, m.clientY - press.y) < TRAVEL) return;
          from = new Map(this.to.grab(id, edges).map((k) => [k, this.to.rect(k)!]));
        }
        const p = this.to.point(m);
        const [dx, dy] = [p.x - start.x, p.y - start.y];
        this.to.move(new Map([...from].map(([k, r]) => [k, edges ? resize(r, edges, dx, dy) : { x: Math.round(r.x + dx), y: Math.round(r.y + dy) }])));
      },
      end: (cancelled) => {
        if (!from) return;
        if (cancelled) this.to.move(new Map([...from].map(([k, r]) => [k, { x: r.x, y: r.y, width: r.width, height: r.height }])));
        this.to.drop(cancelled);
      },
    };
  }

  private pulling(id: string, side: Side): Press {
    const from = { id, side };
    let target: { id: string; side: Side } | null = null;
    return {
      move: (m) => {
        const p = this.to.point(m);
        const card = this.surface.cardAt(p, id);
        target = card ? { id: card.id, side: nearestSide(faceOf(card), p) } : null;
        this.surface.pull(from, p, target);
      },
      end: (cancelled) => {
        this.surface.pull(null);
        if (!cancelled && target) this.to.join(from, target);
      },
    };
  }

  private twice(e: MouseEvent): void {
    const at = e.target as HTMLElement;
    const id = at.closest<HTMLElement>('[data-card]')?.dataset.card;
    // Two quick clicks on a control or a link inside a card are for it.
    if (id && !at.closest('a, button, input, textarea, video, audio, .hcanvas-dot')) this.to.open(id, !!at.closest('.hcanvas-body'));
  }

  private menu(e: MouseEvent): void {
    const at = e.target as HTMLElement;
    if (at.closest('textarea, a')) return;
    const id = at.closest<HTMLElement>('[data-card]')?.dataset.card ?? at.closest<HTMLElement | SVGElement>('[data-line]')?.dataset.line ?? null;
    this.to.select(id);
    this.to.menu(e, id);
  }

  private wheel(e: WheelEvent): void {
    // A pinch on the trackpad arrives as a wheel with Ctrl held.
    const pinch = e.ctrlKey || e.metaKey;
    if (!this.wheeling) this.wheeling = !pinch && scrollsInside(e, this.surface.el) ? 'card' : 'canvas';
    window.clearTimeout(this.wheelEnd);
    this.wheelEnd = window.setTimeout(() => {
      this.wheeling = null;
      this.through('is-wheeling', false);
    }, GESTURE);
    if (this.wheeling === 'card' && !pinch) return;
    e.preventDefault();
    // An app that slides under the pointer does not take over the gesture.
    this.through('is-wheeling', true);
    const px = e.deltaMode === 1 ? 16 : 1;
    if (pinch) {
      const box = this.surface.el.getBoundingClientRect();
      this.to.zoom({ x: e.clientX - box.left, y: e.clientY - box.top }, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * px)) * 0.01));
    } else if (e.shiftKey && !e.deltaX) this.to.pan(-e.deltaY * px, 0);
    else this.to.pan(-e.deltaX * px, -e.deltaY * px);
  }
}

/** Whether something under the pointer, inside a card, still scrolls the way the wheel turns. */
function scrollsInside(e: WheelEvent, end: HTMLElement): boolean {
  for (let el = e.target as HTMLElement | null; el && el !== end; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const style = getComputedStyle(el);
    const down = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
    if (!/(auto|scroll)/.test(down ? style.overflowY : style.overflowX)) continue;
    const [at, room] = down ? [el.scrollTop, el.scrollHeight - el.clientHeight] : [el.scrollLeft, el.scrollWidth - el.clientWidth];
    if (room > 1 && ((down ? e.deltaY : e.deltaX) < 0 ? at > 0 : at < room - 1)) return true;
  }
  return false;
}
