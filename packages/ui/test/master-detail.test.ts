import { afterEach, describe, expect, it, vi } from "vitest";
import { masterDetail } from "../src";
import { designSystemCss } from "./ds-css";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Every element gets the width the test sets (happy-dom lays nothing out); the ResizeObserver fires when told. */
function setup(initial: number) {
  let w = initial;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => w);
  const fire: (() => void)[] = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { cb(0); return 0; });
  vi.stubGlobal("ResizeObserver", class {
    constructor(cb: () => void) { fire.push(cb); }
    observe() {}
    disconnect() {}
  });
  return (n: number) => { w = n; fire.forEach((f) => f()); };
}

describe("masterDetail", () => {
  it("sits side by side from splitFrom, with Back hidden", () => {
    setup(900);
    const md = masterDetail(document.body, { onBack: () => {} });
    expect(md.el.classList.contains("hel-master-detail")).toBe(true);
    expect(md.el.dataset.layout).toBe("split");
    expect(md.single).toBe(false);
    md.setOpen(true);
    expect(md.el.classList.contains("is-open")).toBe(true);
    expect(md.back.el.hidden).toBe(true);
    expect(md.back.el.getAttribute("aria-label")).toBe("Back");
  });

  it("shows one pane when narrow; Back shows with an open item and calls onBack", () => {
    setup(360);
    const onBack = vi.fn();
    const md = masterDetail(document.body, { onBack });
    expect(md.el.dataset.layout).toBe("single");
    expect(md.back.el.hidden).toBe(true);
    md.setOpen(true);
    expect(md.back.el.hidden).toBe(false);
    md.back.el.click();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("follows its own width and says so", () => {
    const resize = setup(900);
    const onLayout = vi.fn();
    const md = masterDetail(document.body, { onBack: () => {}, onLayout, splitFrom: 500, open: true });
    resize(400);
    expect(md.single).toBe(true);
    expect(onLayout).toHaveBeenLastCalledWith(true);
    expect(md.back.el.hidden).toBe(false);
    resize(800);
    expect(md.el.dataset.layout).toBe("split");
    expect(onLayout).toHaveBeenLastCalledWith(false);
  });

  it("keeps the list's scroll while an item covers it", () => {
    setup(360);
    const md = masterDetail(document.body, { onBack: () => {} });
    md.master.scrollTop = 120;
    md.setOpen(true);
    md.master.scrollTop = 0; // a hidden pane loses its scroll
    md.setOpen(false);
    expect(md.master.scrollTop).toBe(120);
  });

  it("sets the list width when asked", () => {
    setup(900);
    const md = masterDetail(document.body, { onBack: () => {}, masterWidth: 320 });
    expect(md.el.style.getPropertyValue("--hel-master-width")).toBe("320px");
  });

  it("has the styles: panes scroll on their own, one at a time when single, empty headers hidden", () => {
    const css = designSystemCss();
    expect(css).toMatch(/\.hel-master-detail-master \{[^}]*width: var\(--hel-master-width, 280px\)/);
    expect(css).toMatch(/\.hel-master-detail-body \{[^}]*overflow: auto/);
    expect(css).toMatch(/\[data-layout="single"\]\.is-open > \.hel-master-detail-master,\s*\.hel-master-detail\[data-layout="single"\]:not\(\.is-open\) > \.hel-master-detail-detail \{ display: none; \}/);
    expect(css).toMatch(/\.hel-master-detail-header:not\(:has\(> :not\(\[hidden\]\)\)\) \{ display: none; \}/);
  });
});
