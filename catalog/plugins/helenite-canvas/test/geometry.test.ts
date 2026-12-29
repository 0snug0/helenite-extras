import { describe, expect, it } from 'vitest';
import { arrow, curve, fit, freePlace, middle, nearestSide, overlaps, resize, seen, toCanvas, zoomAt } from '../src/geometry';

const R = { x: 0, y: 0, width: 200, height: 100 };

describe('geometry', () => {
  it('fits everything below the bar, and does not blow up one card', () => {
    const size = { width: 400, height: 300 };
    const c = fit([{ x: -1000, y: 0, width: 3000, height: 500 }], size, 40);
    const v = seen(c, size);
    expect(v.x).toBeLessThan(-1000);
    expect(v.x + v.width).toBeGreaterThan(2000);
    expect(fit([R], { width: 4000, height: 4000 }).zoom).toBe(1);
    expect(fit([], size).zoom).toBe(1);
  });
  it('zooms around the pointer', () => {
    const c = { x: 10, y: 20, zoom: 1 };
    const at = { x: 130, y: 70 };
    const z = zoomAt(c, at, 1.7);
    expect(toCanvas(z, at).x).toBeCloseTo(toCanvas(c, at).x);
    expect(toCanvas(z, at).y).toBeCloseTo(toCanvas(c, at).y);
  });
  it('resizes from any edge and stops at the least size with the other edge still', () => {
    expect(resize(R, 'se', 10, 20)).toEqual({ x: 0, y: 0, width: 210, height: 120 });
    expect(resize(R, 'nw', 500, 500)).toEqual({ x: 120, y: 40, width: 80, height: 60 });
  });
  it('finds the side a line was dropped at', () => {
    expect(nearestSide(R, { x: 190, y: 60 })).toBe('right');
    expect(nearestSide(R, { x: 100, y: 5 })).toBe('top');
  });
  it('puts a new card beside what is there', () => {
    const at = freePlace({ x: 100, y: 50 }, { width: 200, height: 100 }, [R]);
    expect(overlaps({ ...at, width: 200, height: 100 }, R)).toBe(false);
    expect(freePlace({ x: 100, y: 50 }, { width: 200, height: 100 }, [])).toEqual({ x: 0, y: 0 });
  });
  it('bends a line through its middle and points the arrow at the side', () => {
    expect(middle(curve({ x: 0, y: 0 }, 'right', { x: 100, y: 0 }, 'left'))).toEqual({ x: 50, y: 0 });
    expect(arrow({ x: 0, y: 0 }, 'left', 10)).toMatch(/^M0 0L-10 /);
  });
});
