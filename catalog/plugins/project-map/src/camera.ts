// Pan and zoom: from the map's units to pixels of the canvas.
import type { Point } from './layout';

export interface Size {
  w: number;
  h: number;
}

const MIN = 0.05;
const MAX = 5;
/** Fitting a few dots does not blow them up. */
const FIT_MAX = 1.4;
const MARGIN = 36;

export class Camera {
  x = 0;
  y = 0;
  zoom = 1;

  toScreen([x, y]: Point): Point {
    return [x * this.zoom + this.x, y * this.zoom + this.y];
  }

  /** Dots grow slower than the map does, and stay big enough to see and click. */
  dot(radius: number): number {
    return Math.max(radius > 6 ? 2.5 : 2, radius * Math.min(1.8, Math.sqrt(this.zoom), this.zoom * 1.6));
  }

  pan(dx: number, dy: number): void {
    this.x += dx;
    this.y += dy;
  }

  zoomAt(at: Point, by: number): void {
    const zoom = Math.max(MIN, Math.min(MAX, this.zoom * by));
    const k = zoom / this.zoom;
    this.x = at[0] - (at[0] - this.x) * k;
    this.y = at[1] - (at[1] - this.y) * k;
    this.zoom = zoom;
  }

  fit(points: readonly Point[], size: Size): void {
    if (!points.length) return;
    const span = (k: 0 | 1): [number, number] => points.reduce<[number, number]>(([lo, hi], p) => [Math.min(lo, p[k]), Math.max(hi, p[k])], [Infinity, -Infinity]);
    const [left, right] = span(0);
    const [top, bottom] = span(1);
    const room = (px: number, units: number): number => Math.max(1, px - 2 * MARGIN) / Math.max(1, units);
    this.zoom = Math.max(MIN, Math.min(FIT_MAX, room(size.w, right - left), room(size.h, bottom - top)));
    this.x = size.w / 2 - ((left + right) / 2) * this.zoom;
    this.y = size.h / 2 - ((top + bottom) / 2) * this.zoom;
  }
}
