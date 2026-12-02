// Copied by create-helenite from @helenite/ui. Do not edit.
// Which format an element's width calls for, so a view can change its layout as its panel is resized. DOM only and with
// no imports: create-helenite copies this file into app-vite projects, so it must stay on its own.

/** Format names, each with the narrowest width in px it is used from. The narrowest also covers every width below it. */
export type Formats<F extends string = string> = Readonly<Record<F, number>>;

/** The default formats: one column below 480px, room for two from there, the full design from 760px. */
export const FORMATS = { narrow: 0, medium: 480, wide: 760 } as const;

export type DefaultFormat = keyof typeof FORMATS;

export interface FormatOptions<F extends string = DefaultFormat> {
  /** Default `FORMATS`. */
  formats?: Formats<F>;
}

export interface FormatWatch<F extends string = DefaultFormat> {
  /** The format as of the last look. */
  readonly format: F;
  /** The element's width in px as of the last look; 0 while it has none (a closed panel, a background tab). */
  readonly width: number;
  /** Looks again now. */
  refresh(): void;
  stop(): void;
}

/** A format widens only this far past its line: one design may have a scrollbar the other lacks. */
const SLACK = 16;

/**
 * Calls `onChange` when the element's width crosses into another format, not for other changes of width. It looks on the
 * frame after the element is resized and on `refresh()`. A hidden element keeps its last format; one that has no width
 * yet starts in the widest.
 */
export function watchFormat<F extends string = DefaultFormat>(el: HTMLElement, onChange: (format: F, previous: F) => void, o: FormatOptions<F> = {}): FormatWatch<F> {
  const lines = (Object.entries(o.formats ?? FORMATS) as [F, number][]).sort((a, b) => a[1] - b[1]);
  if (!lines.length) throw new Error("watchFormat: name at least one format");
  /** The index of the widest format whose line `width` has reached. */
  const reached = (width: number): number => lines.reduce((found, [, from], i) => (width >= from ? i : found), 0);

  let width = el.clientWidth;
  let measured = width > 0;
  let at = measured ? reached(width) : lines.length - 1;
  let stopped = false;
  let queued = false;

  const refresh = (): void => {
    if (stopped) return;
    width = el.clientWidth;
    if (!width) return;
    let next = reached(width);
    if (measured && next > at) next = Math.max(at, reached(width - SLACK));
    measured = true;
    if (next === at) return;
    const previous = lines[at]![0];
    at = next;
    onChange(lines[at]![0], previous);
  };

  const win = el.ownerDocument.defaultView;
  // On the next frame: redrawing inside the observer's own callback resizes what it watches, which the browser reports
  // as a ResizeObserver loop error.
  const sizes = win?.ResizeObserver
    ? new win.ResizeObserver(() => {
        if (queued) return;
        queued = true;
        win.requestAnimationFrame(() => {
          queued = false;
          refresh();
        });
      })
    : null;
  sizes?.observe(el);

  return {
    get format() { return lines[at]![0]; },
    get width() { return width; },
    refresh,
    stop() {
      stopped = true;
      sizes?.disconnect();
    },
  };
}
