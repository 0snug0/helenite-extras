import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { designSystemCss } from "./ds-css";
import { TOOLTIP_DELAY, hideTooltip, installTooltips, showTooltip, tooltipPosition, tooltipText } from "../src";

const tip = () => document.querySelector<HTMLElement>(".hel-tooltip");
const over = (el: Element) => el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
const out = (el: Element, to: Element | null = document.body) => el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: to }));

let stop: () => void = () => {};
// Each test starts well past the last tip's close, so none opens "warm" from the one before.
let clock = Date.now() + 60_000;
beforeEach(() => vi.useFakeTimers({ now: (clock += 60_000) }));
afterEach(() => {
  stop();
  hideTooltip(document);
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("tooltipPosition", () => {
  const view = { width: 800, height: 600 };
  it("goes below, centred on the target", () => {
    expect(tooltipPosition({ left: 100, width: 20, top: 100, bottom: 120 }, { width: 60, height: 20 }, view)).toEqual({ left: 80, top: 126, above: false });
  });
  it("keeps 4 px inside the left and right edges", () => {
    expect(tooltipPosition({ left: 0, width: 10, top: 100, bottom: 120 }, { width: 100, height: 20 }, view).left).toBe(4);
    expect(tooltipPosition({ left: 780, width: 10, top: 100, bottom: 120 }, { width: 100, height: 20 }, view).left).toBe(696);
  });
  it("goes above when there is no room below", () => {
    expect(tooltipPosition({ left: 100, width: 20, top: 570, bottom: 590 }, { width: 60, height: 20 }, view)).toMatchObject({ top: 544, above: true });
  });
  it("a tip wider than the view starts 4 px in; one taller than the view starts 4 px from the top", () => {
    expect(tooltipPosition({ left: 100, width: 20, top: 100, bottom: 120 }, { width: 400, height: 20 }, { width: 300, height: 600 }).left).toBe(4);
    expect(tooltipPosition({ left: 100, width: 20, top: 100, bottom: 120 }, { width: 60, height: 900 }, view).top).toBe(4);
  });
  it("stays inside a narrow view (320 x 200) from every corner", () => {
    const small = { width: 320, height: 200 };
    const t = { width: 240, height: 40 };
    for (const r of [{ left: 0, width: 20, top: 0, bottom: 20 }, { left: 300, width: 20, top: 0, bottom: 20 }, { left: 0, width: 20, top: 180, bottom: 200 }, { left: 300, width: 20, top: 180, bottom: 200 }]) {
      const p = tooltipPosition(r, t, small);
      expect(p.left).toBeGreaterThanOrEqual(4);
      expect(p.left + t.width).toBeLessThanOrEqual(small.width - 4);
      expect(p.top).toBeGreaterThanOrEqual(4);
      expect(p.top + t.height).toBeLessThanOrEqual(small.height - 4);
    }
  });
});

describe("tooltipText", () => {
  const el = (html: string) => {
    document.body.innerHTML = html;
    return document.body.firstElementChild!;
  };
  it("reads data-tip, then title, then an icon-only button's aria-label", () => {
    expect(tooltipText(el(`<span data-tip="D" title="T"></span>`))).toBe("D");
    expect(tooltipText(el(`<span title="T"></span>`))).toBe("T");
    expect(tooltipText(el(`<button aria-label="Dismiss"></button>`))).toBe("Dismiss");
    expect(tooltipText(el(`<div class="clickable-icon" aria-label="Close"></div>`))).toBe("Close");
  });
  it("a button that shows its own text, or a plain element's aria-label, gives nothing", () => {
    expect(tooltipText(el(`<button aria-label="Open the note">Open</button>`))).toBe("");
    expect(tooltipText(el(`<div aria-label="x"></div>`))).toBe("");
  });
});

describe("showTooltip", () => {
  it("draws one tip in the theme's .tooltip look, replacing any other", () => {
    document.body.innerHTML = `<button id="a"></button><button id="b"></button>`;
    showTooltip(document.getElementById("a")!, "First");
    showTooltip({ left: 10, width: 10, top: 10, bottom: 20 }, "Second\nline", { document });
    expect(document.querySelectorAll(".tooltip")).toHaveLength(1);
    expect(tip()?.textContent).toBe("Second\nline");
    expect(tip()?.getAttribute("role")).toBe("tooltip");
  });
  it("an owner hides only its own tip; no text hides it", () => {
    const a = {};
    showTooltip({ left: 0, width: 10, top: 0, bottom: 10 }, "Mine", { document, owner: a });
    hideTooltip(document, {});
    expect(tip()?.isConnected).toBe(true);
    hideTooltip(document, a);
    expect(tip()).toBeNull();
    showTooltip({ left: 0, width: 10, top: 0, bottom: 10 }, "Again", { document });
    showTooltip({ left: 0, width: 10, top: 0, bottom: 10 }, "", { document });
    expect(tip()).toBeNull();
  });
});

describe("installTooltips", () => {
  it("shows a title after half a second, with the browser's title held aside meanwhile", () => {
    stop = installTooltips(document);
    document.body.innerHTML = `<span id="s" title="Due Friday">x</span>`;
    const s = document.getElementById("s")!;
    over(s);
    expect(s.hasAttribute("title")).toBe(false);
    vi.advanceTimersByTime(TOOLTIP_DELAY - 1);
    expect(tip()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(tip()?.textContent).toBe("Due Friday");
    out(s);
    expect(tip()).toBeNull();
    expect(s.getAttribute("title")).toBe("Due Friday");
  });
  it("labels an icon-only button from its aria-label, from a hover on the icon inside it", () => {
    stop = installTooltips(document);
    document.body.innerHTML = `<button aria-label="Refresh"><svg></svg></button>`;
    over(document.querySelector("svg")!);
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()?.textContent).toBe("Refresh");
  });
  it("moving straight to the next label shows it at once", () => {
    stop = installTooltips(document);
    document.body.innerHTML = `<button id="a" aria-label="A"></button><button id="b" aria-label="B"></button>`;
    over(document.getElementById("a")!);
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    out(document.getElementById("a")!, document.getElementById("b"));
    over(document.getElementById("b")!);
    expect(tip()?.textContent).toBe("B");
  });
  it("a click hides the tip and cancels a pending one", () => {
    stop = installTooltips(document);
    document.body.innerHTML = `<button aria-label="Save"></button>`;
    const b = document.querySelector("button")!;
    over(b);
    b.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()).toBeNull();
  });
  it("installs once per document: a second copy is a no-op, and stopping the first lets another start", () => {
    stop = installTooltips(document);
    const second = installTooltips(document);
    document.body.innerHTML = `<button aria-label="Once"></button>`;
    over(document.querySelector("button")!);
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(document.querySelectorAll(".tooltip")).toHaveLength(1);
    second();
    expect(tip()?.isConnected).toBe(true);
    stop();
    expect(tip()).toBeNull();
    stop = installTooltips(document, { delay: 0 });
    over(document.querySelector("button")!);
    expect(tip()?.textContent).toBe("Once");
  });
  it('data-tip="" turns a tip off, and a tip an app showed with an owner is left alone', () => {
    stop = installTooltips(document);
    document.body.innerHTML = `<span id="off" data-tip="" title="Hidden"></span><button id="b" aria-label="Mine"></button>`;
    over(document.getElementById("off")!);
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()).toBeNull();
    showTooltip({ left: 0, width: 10, top: 0, bottom: 10 }, "Card", { document, owner: {} });
    over(document.getElementById("b")!);
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()?.textContent).toBe("Card");
  });
  it("an element root shows tips only inside it", () => {
    document.body.innerHTML = `<div id="root"></div><span id="outside" title="No"></span>`;
    stop = installTooltips(document.getElementById("root")!, { delay: 0 });
    over(document.getElementById("outside")!);
    expect(tip()).toBeNull();
  });
});

describe("tooltip CSS", () => {
  const css = designSystemCss();
  it("design-system.css (what app frames load) has the .tooltip look, wrapped to the viewport less 8 px", () => {
    const rule = css.split("\n").find((l) => l.startsWith(".tooltip {")) ?? "";
    expect(rule).toContain("max-width: min(var(--tooltip-max-width, 280px), calc(100vw - 8px))");
    expect(rule).toContain("box-sizing: border-box");
    expect(rule).toContain("overflow-wrap: anywhere");
    expect(css).toMatch(/\.hel-tooltip \{ pointer-events: none; \}/);
  });
});
