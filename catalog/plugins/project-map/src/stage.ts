// The canvas: its size, pointer, wheel and keys, and when it draws. It draws once for each change, and again and again
// only while a session pulses and the map can be seen.
import { displayTooltip } from 'obsidian';
import { Camera, type Size } from './camera';
import { hit, paint, paintPulse, readPalette, working, type Palette, type Scene } from './paint';
import type { Point } from './layout';

/** A pulse is slow, so it does not need every frame. */
const PULSE_EVERY_MS = 45;
/** A pointer that moved less than this was a click. */
const CLICK_PX = 4;

export class Stage {
  readonly canvas: HTMLCanvasElement;
  private cam = new Camera();
  private size: Size = { w: 0, h: 0 };
  private scene: Scene | null = null;
  private palette: Palette | null = null;
  /** The map without its pulses, so a pulse redraws only itself. */
  private still: HTMLCanvasElement;
  /** Until you pan or zoom, the map keeps itself fitted to the tab. */
  private fitted = true;
  private frame = 0;
  private timer = 0;
  private hovered = -1;
  private anchor: HTMLElement;
  private stops: (() => void)[] = [];

  constructor(parent: HTMLElement, private onPick: (i: number) => void) {
    this.canvas = parent.createEl('canvas', { cls: 'project-map-canvas', attr: { tabindex: '0', role: 'img' } });
    this.still = parent.ownerDocument.createElement('canvas');
    // What a dot's tooltip hangs on, as a dot is no element.
    this.anchor = parent.createDiv({ cls: 'project-map-anchor' });
    const seen = new ResizeObserver(() => this.measure());
    seen.observe(this.canvas);
    const doc = parent.ownerDocument;
    const back = (): void => this.draw();
    doc.addEventListener('visibilitychange', back);
    this.stops.push(() => seen.disconnect(), () => doc.removeEventListener('visibilitychange', back));
    this.listen();
  }

  destroy(): void {
    for (const stop of this.stops) stop();
    this.hover(-1);
    this.win.cancelAnimationFrame(this.frame);
    this.win.clearTimeout(this.timer);
    this.scene = null;
  }

  show(scene: Scene | null): void {
    const first = !this.scene;
    this.scene = scene;
    this.hover(-1);
    if (first || this.fitted) this.fitNow();
    this.draw();
  }

  /** Reads the theme's colours again. */
  restyle(): void {
    this.palette = null;
    this.draw();
  }

  fit(): void {
    this.fitted = true;
    this.fitNow();
    this.draw();
  }

  /** The canvas's own window, which is another one in a popout. */
  private get win(): Window {
    return this.canvas.ownerDocument.defaultView ?? window;
  }

  private get visible(): boolean {
    return this.size.w > 0 && this.canvas.isConnected && this.canvas.offsetParent !== null && this.canvas.ownerDocument.visibilityState !== 'hidden';
  }

  private measure(): void {
    this.size = { w: this.canvas.clientWidth, h: this.canvas.clientHeight };
    if (!this.size.w || !this.size.h) return;
    // A move to a side panel or another window changes what is behind the map.
    this.palette = null;
    if (this.fitted) this.fitNow();
    this.draw();
  }

  private fitNow(): void {
    // To every dot, hidden ones too, so hiding a kind or a replay does not move the map.
    if (this.scene && this.size.w) this.cam.fit(this.scene.places, this.size);
  }

  /** Draws in the next frame, once however often it is asked. */
  draw(): void {
    if (this.frame) return;
    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = 0;
      this.drawNow();
    });
  }

  private drawNow(): void {
    this.win.clearTimeout(this.timer);
    if (!this.visible) return;
    const ratio = this.win.devicePixelRatio || 1;
    for (const c of [this.canvas, this.still]) {
      const [w, h] = [Math.round(this.size.w * ratio), Math.round(this.size.h * ratio)];
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
    }
    const ctx = this.still.getContext('2d')!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.palette ??= readPalette(this.canvas);
    if (this.scene) paint(ctx, this.size, this.cam, this.palette, this.scene);
    else ctx.clearRect(0, 0, this.size.w, this.size.h);
    this.pulse(ratio);
  }

  private pulse(ratio: number): void {
    const ctx = this.canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.still, 0, 0);
    const { scene, palette } = this;
    if (!scene || !palette || !working(scene).length) return;
    const calm = this.win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintPulse(ctx, this.cam, palette, scene, calm ? null : performance.now());
    if (calm) return;
    // A hidden tab stops here; its size or the window's visibility starts it again.
    this.timer = this.win.setTimeout(() => {
      if (this.visible) this.pulse(ratio);
    }, PULSE_EVERY_MS);
  }

  private at(e: MouseEvent): Point {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  private moved(change: () => void): void {
    this.fitted = false;
    this.hover(-1);
    change();
    this.draw();
  }

  private listen(): void {
    const { canvas, cam } = this;
    let from: Point | null = null;
    let dragging = false;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      from = [e.clientX, e.clientY];
      dragging = false;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!from) return this.hover(this.scene ? hit(cam, this.scene, this.at(e)) : -1);
      const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
      if (!dragging && Math.hypot(dx, dy) < CLICK_PX) return;
      dragging = true;
      from = [e.clientX, e.clientY];
      this.moved(() => cam.pan(dx, dy));
      canvas.toggleClass('is-dragging', true);
    });
    const end = (e: PointerEvent): void => {
      if (from && !dragging && e.type === 'pointerup' && this.scene) this.onPick(hit(cam, this.scene, this.at(e)));
      from = null;
      canvas.toggleClass('is-dragging', false);
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => this.hover(-1));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const lines = e.deltaMode === 1 ? 16 : 1;
        // A pinch comes as a wheel with Ctrl, in smaller steps.
        const step = Math.max(-120, Math.min(120, e.deltaY * lines)) * (e.ctrlKey ? 0.01 : 0.002);
        if (step) this.moved(() => cam.zoomAt(this.at(e), Math.exp(-step)));
      },
      { passive: false },
    );
    canvas.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const middle: Point = [this.size.w / 2, this.size.h / 2];
      const keys: Record<string, () => void> = {
        ArrowLeft: () => this.moved(() => cam.pan(40, 0)),
        ArrowRight: () => this.moved(() => cam.pan(-40, 0)),
        ArrowUp: () => this.moved(() => cam.pan(0, 40)),
        ArrowDown: () => this.moved(() => cam.pan(0, -40)),
        '+': () => this.moved(() => cam.zoomAt(middle, 1.25)),
        '=': () => this.moved(() => cam.zoomAt(middle, 1.25)),
        '-': () => this.moved(() => cam.zoomAt(middle, 0.8)),
        '0': () => this.fit(),
        Escape: () => this.onPick(-1),
      };
      const run = keys[e.key];
      if (!run) return;
      e.preventDefault();
      run();
    });
  }

  private hover(i: number): void {
    if (i === this.hovered) return;
    this.hovered = i;
    this.canvas.toggleClass('is-over', i >= 0);
    this.anchor.dispatchEvent(new MouseEvent('mouseleave'));
    const s = this.scene;
    if (i < 0 || !s) return;
    const [x, y] = this.cam.toScreen(s.places[i]!);
    this.anchor.style.left = `${x}px`;
    this.anchor.style.top = `${y}px`;
    displayTooltip(this.anchor, s.graph.dots[i]!.title, { gap: 14 });
  }
}
