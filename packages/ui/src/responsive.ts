import { watchFormat, type DefaultFormat, type FormatOptions, type FormatWatch } from "./format";
import { make } from "./states";

export interface ResponsiveOptions<F extends string = DefaultFormat> extends FormatOptions<F> {
  /**
   * Draws a format into `el`, which is emptied first: once at the start, then each time the width crosses into another
   * format. What it returns is called before the next drawing and on `stop()`.
   */
  render?: (el: HTMLElement, format: F) => void | (() => void);
  /** Called when the format changes, before it is drawn. */
  onChange?: (format: F, previous: F) => void;
}

export interface ResponsiveHandle<F extends string = DefaultFormat> extends FormatWatch<F> {
  /** `hel-responsive`, with the format in `data-format`. */
  el: HTMLElement;
  /** Draws the current format again, after the data changed. */
  redraw(): void;
}

/**
 * A block that changes its layout to fit its own width, as its panel is resized. It is a size container too, so CSS can
 * restyle it with `@container hel-responsive (...)` or `[data-format="narrow"]` without `render`.
 */
export function responsive<F extends string = DefaultFormat>(parent: HTMLElement, o: ResponsiveOptions<F> = {}): ResponsiveHandle<F> {
  const el = make(parent, "div", ["hel-responsive"]);
  let cleanup: (() => void) | null = null;
  let stopped = false;
  const clean = (): void => {
    const run = cleanup;
    cleanup = null;
    run?.();
  };
  let drawing = false;
  let again = false;
  const draw = (): void => {
    if (!o.render || stopped) return;
    // Asked for from inside `render`: drawn after it returns.
    if (drawing) {
      again = true;
      return;
    }
    drawing = true;
    try {
      // At most one more pass, so a `render` that always asks again cannot loop.
      for (let pass = 0; pass < 2 && !stopped; pass++) {
        again = false;
        clean();
        el.replaceChildren();
        cleanup = o.render(el, watch.format) || null;
        if (!again) break;
      }
    } finally {
      drawing = false;
      // Stopped from inside `render`: what it just returned is not kept.
      if (stopped) clean();
    }
  };
  const watch = watchFormat<F>(el, (format, previous) => {
    el.dataset.format = format;
    o.onChange?.(format, previous);
    draw();
  }, o);
  const stop = (): void => {
    stopped = true;
    watch.stop();
    clean();
  };
  el.dataset.format = watch.format;
  try {
    draw();
  } catch (e) {
    // The caller gets no handle to stop it with.
    stop();
    throw e;
  }
  return {
    el,
    get format() { return watch.format; },
    get width() { return watch.width; },
    refresh: () => watch.refresh(),
    redraw: draw,
    stop,
  };
}
