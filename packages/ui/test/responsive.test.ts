import { afterEach, describe, expect, it, vi } from "vitest";
import { columnGrid, FORMATS, responsive, watchFormat } from "../src";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** An element with a width the test controls (happy-dom lays nothing out). */
function box(width = 900) {
  const el = document.body.appendChild(document.createElement("div"));
  let w = width;
  Object.defineProperty(el, "clientWidth", { get: () => w, configurable: true });
  return { el, setWidth: (n: number) => { w = n; } };
}

/** Gives every element the width the test sets: `responsive` makes its own element. */
function widths(initial: number) {
  let w = initial;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => w);
  return (n: number) => { w = n; };
}

/** A ResizeObserver the test fires, with frames it runs. */
function observers() {
  const fire: (() => void)[] = [];
  const frames: FrameRequestCallback[] = [];
  const disconnect = vi.fn();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
  vi.stubGlobal("ResizeObserver", class {
    constructor(cb: () => void) { fire.push(cb); }
    observe() {}
    disconnect = disconnect;
  });
  return { resize: () => fire.forEach((f) => f()), frame: () => frames.splice(0).forEach((f) => f(0)), frames, disconnect };
}

describe("watchFormat", () => {
  it.each([[200, "narrow"], [479, "narrow"], [480, "medium"], [759, "medium"], [760, "wide"], [2000, "wide"]])(
    "reads %ipx as %s with the default formats",
    (width, format) => {
      const watch = watchFormat(box(width).el, () => {});
      expect(watch.format).toBe(format);
      expect(watch.width).toBe(width);
      watch.stop();
    },
  );

  it("takes the caller's formats in any order, and the narrowest below them all", () => {
    const v = box(100);
    const watch = watchFormat(v.el, () => {}, { formats: { board: 600, list: 200 } });
    expect(watch.format).toBe("list");
    v.setWidth(700);
    watch.refresh();
    expect(watch.format).toBe("board");
    watch.stop();
  });

  it("refuses no formats", () => {
    expect(() => watchFormat(box().el, () => {}, { formats: {} })).toThrow(/format/);
  });

  it("calls back only when the width crosses into another format", () => {
    const v = box(900);
    const seen = vi.fn();
    const watch = watchFormat(v.el, seen);
    v.setWidth(800);
    watch.refresh();
    expect(seen).not.toHaveBeenCalled();
    v.setWidth(300);
    watch.refresh();
    expect(seen.mock.calls).toEqual([["narrow", "wide"]]);
    watch.stop();
  });

  it("widens only a little past the line, so a scrollbar cannot flip it to and fro", () => {
    const v = box(470);
    const watch = watchFormat(v.el, () => {});
    const at = (n: number) => { v.setWidth(n); watch.refresh(); return watch.format; };
    expect(at(490)).toBe("narrow");
    expect(at(496)).toBe("medium");
    expect(at(480)).toBe("medium");
    expect(at(470)).toBe("narrow");
    // Two formats up at once: past the first line's slack, not yet past the second's.
    expect(at(770)).toBe("medium");
    expect(at(776)).toBe("wide");
    watch.stop();
  });

  it("keeps the last format while hidden", () => {
    const v = box(300);
    const seen = vi.fn();
    const watch = watchFormat(v.el, seen);
    v.setWidth(0);
    watch.refresh();
    expect(seen).not.toHaveBeenCalled();
    expect(watch).toMatchObject({ format: "narrow", width: 0 });
    watch.stop();
  });

  it("starts widest until it has a width, then takes the first one as it is", () => {
    const v = box(0);
    const seen = vi.fn();
    const watch = watchFormat(v.el, seen);
    expect(watch.format).toBe("wide");
    v.setWidth(481);
    watch.refresh();
    expect(watch.format).toBe("medium");
    expect(seen).toHaveBeenCalledTimes(1);
    watch.stop();
  });

  it("looks again on the frame after a resize, once, and not after stop", () => {
    const o = observers();
    const v = box(900);
    const seen = vi.fn();
    const watch = watchFormat(v.el, seen);
    v.setWidth(300);
    o.resize();
    o.resize();
    expect(seen).not.toHaveBeenCalled();
    expect(o.frames).toHaveLength(1);
    o.frame();
    expect(seen).toHaveBeenCalledTimes(1);
    v.setWidth(900);
    o.resize();
    watch.stop();
    o.frame();
    watch.refresh();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(o.disconnect).toHaveBeenCalled();
  });
});

describe("responsive", () => {
  it("draws the format that fits and says it on the element", () => {
    widths(300);
    const view = responsive(document.body, { render: (el, format) => { el.textContent = format; } });
    expect(view.el.parentElement).toBe(document.body);
    expect(view.el.classList.contains("hel-responsive")).toBe(true);
    expect(view.el.dataset.format).toBe("narrow");
    expect(view.el.textContent).toBe("narrow");
    expect(view.format).toBe("narrow");
    expect(view.width).toBe(300);
    view.stop();
  });

  it("redraws into an empty element when the format changes, cleaning up the last drawing first", () => {
    const setWidth = widths(900);
    const log: string[] = [];
    const view = responsive(document.body, {
      render: (el, format) => {
        log.push(`draw ${format} into ${el.childElementCount}`);
        el.appendChild(document.createElement("span"));
        return () => log.push(`clean ${format}`);
      },
      onChange: (format, previous) => log.push(`${previous} > ${format}`),
    });
    setWidth(800);
    view.refresh();
    setWidth(300);
    view.refresh();
    expect(view.el.dataset.format).toBe("narrow");
    view.stop();
    view.stop();
    expect(log).toEqual(["draw wide into 0", "wide > narrow", "clean wide", "draw narrow into 0", "clean narrow"]);
  });

  it("redraw() draws the same format again, and nothing after stop", () => {
    widths(900);
    const render = vi.fn();
    const view = responsive(document.body, { render });
    view.redraw();
    expect(render).toHaveBeenCalledTimes(2);
    view.stop();
    view.redraw();
    expect(render).toHaveBeenCalledTimes(2);
  });

  it("without render leaves what the caller put in it", () => {
    const setWidth = widths(900);
    const view = responsive(document.body);
    view.el.appendChild(document.createElement("p"));
    setWidth(300);
    view.refresh();
    view.redraw();
    expect(view.el.dataset.format).toBe("narrow");
    expect(view.el.querySelector("p")).not.toBeNull();
    view.stop();
  });

  it("a redraw() asked for during a drawing draws once more afterwards, not inside it", () => {
    const setWidth = widths(900);
    const log: string[] = [];
    let again: (() => void) | null = null;
    const view = responsive(document.body, {
      render: (el, format) => {
        log.push(`start ${format}`);
        again?.();
        el.appendChild(document.createElement("span"));
        log.push("end");
        return () => log.push("clean");
      },
    });
    log.length = 0;
    // Asked for every time: still one extra drawing, not a loop.
    again = () => view.redraw();
    setWidth(300);
    view.refresh();
    expect(log).toEqual(["clean", "start narrow", "end", "clean", "start narrow", "end"]);
    expect(view.el.childElementCount).toBe(1);
    view.stop();
  });

  it("cleans up a drawing that stopped the block", () => {
    const setWidth = widths(900);
    const clean = vi.fn();
    const view = responsive(document.body, {
      render: (_, format) => {
        if (format === "narrow") view.stop();
        return () => clean(format);
      },
    });
    setWidth(300);
    view.refresh();
    expect(clean.mock.calls).toEqual([["wide"], ["narrow"]]);
  });

  it("stops watching when the first drawing throws", () => {
    const o = observers();
    widths(900);
    expect(() => responsive(document.body, { render: () => { throw new Error("no data"); } })).toThrow("no data");
    expect(o.disconnect).toHaveBeenCalled();
  });

  it("takes its own formats", () => {
    widths(500);
    const view = responsive(document.body, { formats: { stacked: 0, side: 640 } });
    expect(view.format).toBe("stacked");
    expect(FORMATS).toEqual({ narrow: 0, medium: 480, wide: 760 });
    view.stop();
  });
});

describe("columnGrid", () => {
  it("is a grid that re-wraps, with the caller's narrowest column", () => {
    const el = columnGrid(document.body, { min: 160 });
    expect(el.parentElement).toBe(document.body);
    expect(el.classList.contains("hel-column-grid")).toBe(true);
    expect(el.style.getPropertyValue("--hel-column-min")).toBe("160px");
    expect(columnGrid(document.body).style.getPropertyValue("--hel-column-min")).toBe("");
  });
});
