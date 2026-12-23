import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawStage } from '../src/stage';

function fake() {
  const listeners: Record<string, (e: unknown) => void> = {};
  const classes = new Set<string>();
  return {
    listeners,
    classes,
    scrollLeft: 0,
    scrollTop: 0,
    scrollWidth: 1000,
    scrollHeight: 800,
    clientWidth: 400,
    clientHeight: 300,
    classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)), remove: (c: string) => classes.delete(c) },
    addEventListener: (type: string, fn: (e: unknown) => void) => (listeners[type] = fn),
    appendChild: () => {},
    setPointerCapture: () => {},
    remove: () => {},
  };
}

describe('a picture', () => {
  afterEach(() => vi.unstubAllGlobals());

  const setup = () => {
    const img = fake();
    const el = fake();
    const zooms: boolean[] = [];
    vi.stubGlobal('document', { createElement: () => img });
    drawStage(el as unknown as HTMLElement, 'image', 'file:///a.png', 'a', { onReady: () => {}, onError: () => {}, onZoom: (z) => zooms.push(z) });
    const pointer = (type: string, x: number, y: number) => img.listeners[type]!({ button: 0, pointerId: 1, clientX: x, clientY: y });
    return { el, zooms, pointer };
  };

  it('switches to actual size on a click, in the middle of the picture', () => {
    const { el, zooms, pointer } = setup();
    pointer('pointerdown', 10, 10);
    pointer('pointerup', 11, 10);
    expect(zooms).toEqual([true]);
    expect([el.scrollLeft, el.scrollTop]).toEqual([300, 250]);
  });

  it('moves with a drag at actual size, and a drag is not a click', () => {
    const { el, zooms, pointer } = setup();
    pointer('pointerdown', 10, 10);
    pointer('pointerup', 10, 10);
    pointer('pointerdown', 200, 200);
    pointer('pointermove', 150, 180);
    pointer('pointerup', 150, 180);
    expect([el.scrollLeft, el.scrollTop]).toEqual([350, 270]);
    expect(zooms).toEqual([true]);
  });
});
