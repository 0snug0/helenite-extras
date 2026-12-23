import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawer, type DrawerHandle, type DrawerOptions } from "../src";

const html = document.documentElement;
const opened: DrawerHandle[] = [];
const open = (o: Partial<DrawerOptions> = {}): DrawerHandle => {
  const d = drawer({ label: "Mara Voss", onClose: () => {}, resizable: true, ...o });
  opened.push(d);
  return d;
};
let width = 0;
let observers = new Set<() => void>();
const resizePane = (w: number) => {
  width = w;
  for (const f of [...observers]) f();
};

beforeEach(() => {
  document.body.innerHTML = `<div id="app"></div>`;
  width = 1200;
  observers = new Set();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { cb(0); return 0; });
  vi.stubGlobal("ResizeObserver", class {
    constructor(private cb: () => void) {}
    observe() { observers.add(this.cb); }
    disconnect() { observers.delete(this.cb); }
  });
});
afterEach(() => {
  for (const d of opened.splice(0)) d.destroy();
  html.removeAttribute("style");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const handle = (d: DrawerHandle) => d.el.querySelector<HTMLElement>(".hel-drawer-resize")!;
const widthOf = (d: DrawerHandle) => d.el.style.getPropertyValue("--hel-drawer-width");
const pointer = (el: HTMLElement, type: string, clientX: number, button = 0) =>
  el.dispatchEvent(new PointerEvent(type, { clientX, button, pointerId: 1, bubbles: true, cancelable: true }));
const drag = (el: HTMLElement, from: number, to: number) => {
  pointer(el, "pointerdown", from);
  pointer(el, "pointermove", to);
  pointer(el, "pointerup", to);
};
const key = (el: HTMLElement, type: "keydown" | "keyup", k: string) => {
  const e = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};

describe("drawer: resizing", () => {
  it("has no handle unless asked", () => {
    expect(open({ resizable: false }).el.querySelector(".hel-drawer-resize")).toBeNull();
  });

  it("is a focusable separator with a tooltip", () => {
    const h = handle(open());
    expect(h.tabIndex).toBe(0);
    expect(h.getAttribute("role")).toBe("separator");
    expect(document.getElementById(h.getAttribute("aria-labelledby")!)!.textContent).toBe("Drag to resize");
    expect([h.getAttribute("aria-valuemin"), h.getAttribute("aria-valuenow"), h.getAttribute("aria-valuemax")]).toEqual(["400", "400", "840"]);
  });

  it("shows its tooltip where the pointer rests, until it leaves", () => {
    vi.useFakeTimers();
    const h = handle(open());
    h.dispatchEvent(new PointerEvent("pointerenter", { clientY: 300 }));
    expect(document.querySelector(".tooltip")).toBeNull();
    vi.advanceTimersByTime(500);
    const tip = document.querySelector<HTMLElement>(".tooltip")!;
    expect(tip.textContent).toBe("Drag to resize");
    expect(Number.parseFloat(tip.style.top)).toBe(322);
    h.dispatchEvent(new PointerEvent("pointerleave"));
    expect(document.querySelector(".tooltip")).toBeNull();
    vi.useRealTimers();
  });

  it("follows a drag, with the page's room, and reports once at the end", () => {
    const onResize = vi.fn();
    const d = open({ onResize });
    const h = handle(d);
    pointer(h, "pointerdown", 800);
    expect(h.classList.contains("is-dragging")).toBe(true);
    pointer(h, "pointermove", 700);
    pointer(h, "pointermove", 650);
    expect(widthOf(d)).toBe("550px");
    expect(html.style.paddingRight).toBe("550px");
    expect(onResize).not.toHaveBeenCalled();
    pointer(h, "pointerup", 650);
    expect(h.classList.contains("is-dragging")).toBe(false);
    expect(onResize.mock.calls).toEqual([[550]]);
    pointer(h, "pointermove", 100);
    expect(widthOf(d)).toBe("550px");
  });

  it("stops at 400 and at the pane less 360", () => {
    const onResize = vi.fn();
    const d = open({ onResize });
    drag(handle(d), 800, -2000);
    expect(widthOf(d)).toBe("840px");
    drag(handle(d), 0, 2000);
    expect(widthOf(d)).toBe("400px");
    expect(onResize.mock.calls).toEqual([[840], [400]]);
  });

  it("reports nothing for a click, another button or a drag back to where it was", () => {
    const onResize = vi.fn();
    const d = open({ onResize });
    const h = handle(d);
    drag(h, 800, 800);
    pointer(h, "pointerdown", 800, 2);
    pointer(h, "pointermove", 600);
    pointer(h, "pointerdown", 800);
    pointer(h, "pointermove", 700);
    pointer(h, "pointermove", 800);
    pointer(h, "pointerup", 800);
    expect(onResize).not.toHaveBeenCalled();
    expect(widthOf(d)).toBe("400px");
  });

  it("Left widens and Right narrows, reported when the key is let go", () => {
    const onResize = vi.fn();
    const d = open({ onResize, width: 500 });
    const h = handle(d);
    expect(key(h, "keydown", "ArrowLeft").defaultPrevented).toBe(true);
    key(h, "keydown", "ArrowLeft");
    expect(widthOf(d)).toBe("532px");
    expect(onResize).not.toHaveBeenCalled();
    key(h, "keyup", "ArrowLeft");
    key(h, "keydown", "ArrowRight");
    key(h, "keyup", "ArrowRight");
    expect(onResize.mock.calls).toEqual([[532], [516]]);
    expect(html.style.paddingRight).toBe("516px");
  });

  it("a double-click returns to the default", () => {
    const onResize = vi.fn();
    const d = open({ onResize, width: 600 });
    handle(d).dispatchEvent(new MouseEvent("dblclick"));
    expect(widthOf(d)).toBe("400px");
    expect(html.style.paddingRight).toBe("400px");
    expect(onResize.mock.calls).toEqual([[400]]);
  });

  it("shows a kept width too big for the pane smaller, and brings it back, reporting nothing", () => {
    const onResize = vi.fn();
    const d = open({ onResize, width: 700 });
    expect(widthOf(d)).toBe("700px");
    resizePane(900);
    expect(widthOf(d)).toBe("540px");
    expect(html.style.paddingRight).toBe("540px");
    resizePane(1200);
    expect(widthOf(d)).toBe("700px");
    expect(onResize).not.toHaveBeenCalled();
  });

  it("has no handle while it covers the page", () => {
    const d = open({ width: 600 });
    resizePane(500);
    expect(d.el.dataset.layout).toBe("cover");
    expect(handle(d).hidden).toBe(true);
    expect(html.style.paddingRight).toBe("");
    resizePane(1200);
    expect(handle(d).hidden).toBe(false);
    expect(html.style.paddingRight).toBe("600px");
  });

  it("in a plugin's view, the view's margin follows", () => {
    document.body.innerHTML = `<div class="workspace"><div class="leaf"><div class="view-content"></div></div></div>`;
    const page = document.querySelector<HTMLElement>(".view-content")!;
    const d = open({ page });
    drag(handle(d), 800, 700);
    expect(page.style.marginRight).toBe("500px");
    d.destroy();
    expect(page.getAttribute("style") ?? "").toBe("");
    expect(observers.size).toBe(0);
  });

  it("destroyed during a drag, reports where it got to", () => {
    const onResize = vi.fn();
    const d = open({ onResize });
    pointer(handle(d), "pointerdown", 800);
    pointer(handle(d), "pointermove", 750);
    d.destroy();
    expect(onResize.mock.calls).toEqual([[450]]);
  });
});
