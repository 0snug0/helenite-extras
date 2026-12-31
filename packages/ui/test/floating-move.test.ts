import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { floatingButton, type FloatingOptions } from "../src";
import { designSystemCss } from "./ds-css";

// happy-dom lays nothing out, so the boxes are placed here by the same sums as 06i-design-system-floating.css.
let W = 1000;
const H = 600, TAB = 48, INSET = 16, ABOVE = 24, EDGE = 8;
const clamp = (least: number, v: number, most: number) => Math.max(least, Math.min(v, most));

function make(o: FloatingOptions = {}) {
  const f = floatingButton(document.body.appendChild(document.createElement("div")), { open: true, ...o });
  const px = (el: HTMLElement, name: string) => parseFloat(el.style.getPropertyValue(name)) || 0;
  const p = f.panel.el;
  const at = () => (px(f.el, "--hel-floating-at") / 100) * W;
  const width = () => Math.min(px(p, "--hel-floating-width"), W - 2 * INSET);
  const height = () => Math.min(px(p, "--hel-floating-height"), H - ABOVE - EDGE);
  const left = () => clamp(EDGE, clamp(INSET, at() - width() / 2, W - INSET - width()) + px(p, "--hel-floating-dx"), W - EDGE - width());
  const top = () => H - height() - clamp(ABOVE, ABOVE + px(p, "--hel-floating-dy"), H - EDGE - height());
  const lay = (el: HTMLElement, boxes: Record<string, () => number>) => {
    for (const [k, get] of Object.entries(boxes)) Object.defineProperty(el, k, { configurable: true, get });
  };
  lay(f.el, { clientWidth: () => W, clientHeight: () => H });
  lay(f.button, { offsetWidth: () => TAB, offsetLeft: () => clamp(EDGE, at() - TAB / 2, W - TAB - EDGE) });
  lay(p, { offsetWidth: width, offsetHeight: height, offsetLeft: left, offsetTop: top });
  return { ...f, box: () => ({ left: left(), top: top(), width: width(), height: height() }) };
}

const point = (el: Element, type: string, x: number, y: number, buttons = 1) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons, clientX: x, clientY: y }));
const pull = (el: Element, x: number, y: number) => {
  point(el, "pointerdown", 500, 300);
  point(el, "pointermove", 500 + x / 2, 300 + y / 2);
  point(el, "pointermove", 500 + x, 300 + y);
};
const drag = (el: Element, x: number, y: number) => {
  pull(el, x, y);
  point(el, "pointerup", 500 + x, 300 + y, 0);
};
const press = (el: Element, key: string, more: KeyboardEventInit = {}) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more }));

beforeEach(() => void (W = 1000));
afterEach(() => {
  document.body.innerHTML = "";
  document.body.className = "";
});

describe("the tab's place", () => {
  it("is the middle unless given one, and stays within 0 to 100", () => {
    expect(make().at()).toBe(50);
    expect(make({ at: 20 }).at()).toBe(20);
    expect(make({ at: Number.NaN }).at()).toBe(50);
    const f = make({ at: 140 });
    expect(f.at()).toBe(100);
    f.setAt(-3);
    expect([f.at(), f.el.style.getPropertyValue("--hel-floating-at")]).toEqual([0, "0"]);
  });

  it("snaps to the middle when near it", () => {
    const f = make({ at: 20 });
    f.setAt(51);
    expect(f.at()).toBe(50);
    f.setAt(51.5);
    expect(f.at()).toBe(51.5);
  });

  it("moves by the Left and Right keys and says so; from an end the first press shows", () => {
    const onMove = vi.fn();
    const f = make({ onMove });
    press(f.button, "ArrowLeft");
    expect(onMove).toHaveBeenLastCalledWith(48.4);
    press(f.button, "ArrowRight");
    expect(onMove).toHaveBeenLastCalledWith(50);
    press(f.button, "ArrowRight", { metaKey: true });
    expect(onMove).toHaveBeenCalledTimes(2);
    f.setAt(0);
    press(f.button, "ArrowRight");
    expect(f.button.offsetLeft).toBe(EDGE + 16);
  });
});

describe("dragging the panel", () => {
  it("goes with the pointer by its head and stays inside the parent, above the tab's edge", () => {
    const f = make();
    expect(f.box()).toMatchObject({ left: 314, top: 136 });
    drag(f.panel.head, -100, -50);
    expect(f.box()).toMatchObject({ left: 214, top: 86 });
    drag(f.panel.head, -900, -900);
    expect(f.box()).toMatchObject({ left: EDGE, top: EDGE });
    drag(f.panel.head, 2000, 2000);
    expect(f.box()).toMatchObject({ left: W - EDGE - 372, top: 136 });
    expect(document.body.classList.contains("is-grabbing")).toBe(false);
  });

  it("is back above the tab once closed, and after a double click on the head", () => {
    const f = make();
    drag(f.panel.head, -100, -50);
    f.setOpen(false);
    f.setOpen(true);
    expect(f.box()).toMatchObject({ left: 314, top: 136 });
    drag(f.panel.head, -100, -50);
    f.panel.head.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(f.box()).toMatchObject({ left: 314, top: 136 });
  });

  it("is not put back by a double click on a button beside the title", () => {
    const f = make();
    const beside = f.panel.titleActions.appendChild(document.createElement("button"));
    drag(f.panel.head, -100, -50);
    beside.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(f.box()).toMatchObject({ left: 214, top: 86 });
  });

  it("goes back to where the drag started on Escape, and stays open", () => {
    const f = make();
    drag(f.panel.head, -100, -50);
    pull(f.panel.head, 60, 20);
    press(f.panel.head, "Escape");
    expect(f.box()).toMatchObject({ left: 214, top: 86 });
    point(f.panel.head, "pointermove", 700, 400);
    expect(f.box()).toMatchObject({ left: 214, top: 86 });
    expect(f.isOpen()).toBe(true);
  });

  it("keeps a press on the title a click, and a drag by it none", () => {
    const f = make();
    const click = vi.fn();
    f.panel.title({ text: "Plan", onClick: click });
    const name = f.panel.head.querySelector<HTMLElement>("button")!;
    drag(name, 3, 2);
    name.click();
    expect(click).toHaveBeenCalledTimes(1);
    expect(f.box().left).toBe(314);
    drag(name, 80, 0);
    name.click();
    expect(click).toHaveBeenCalledTimes(1);
    expect(f.box().left).toBe(394);
    name.click();
    expect(click).toHaveBeenCalledTimes(2);
  });

  it("does not start from an action, in a narrow parent, or once the button was let go elsewhere", () => {
    const f = make();
    drag(f.panel.actions.appendChild(document.createElement("button")), -100, 0);
    expect(f.box().left).toBe(314);
    const beside = f.panel.titleActions.appendChild(document.createElement("button"));
    drag(beside, -100, 0);
    expect(f.box().left).toBe(314);
    point(f.panel.head, "pointerdown", 500, 300);
    point(f.panel.head, "pointermove", 400, 300, 0);
    expect(f.box().left).toBe(314);
    W = 380;
    const at = f.box().left;
    drag(f.panel.head, -100, 0);
    expect(f.box().left).toBe(at);
  });

  it("gives up a drag under way when it closes", () => {
    const f = make();
    pull(f.panel.head, 60, 20);
    f.setOpen(false);
    expect(document.body.classList.contains("is-grabbing")).toBe(false);
    f.setOpen(true);
    expect(f.box().left).toBe(314);
  });
});

describe("pulling the panel's sides and corners", () => {
  const zone = (f: ReturnType<typeof make>, side: string) => f.el.querySelector(`.hel-floating-grip.is-${side}`)!;
  // Above the tab: { left: 314, top: 136, width: 372, height: 440 }, its right side at 686 and its bottom at 576.
  it.each([
    ["n", { left: 314, top: 106, width: 372, height: 470 }],
    ["s", { left: 314, top: 136, width: 372, height: 410 }],
    ["e", { left: 314, top: 136, width: 342, height: 440 }],
    ["w", { left: 284, top: 136, width: 402, height: 440 }],
    ["ne", { left: 314, top: 106, width: 342, height: 470 }],
    ["nw", { left: 284, top: 106, width: 402, height: 470 }],
    ["se", { left: 314, top: 136, width: 342, height: 410 }],
    ["sw", { left: 284, top: 136, width: 402, height: 410 }],
  ])("moves only what is pulled: %s", (side, after) => {
    const onResize = vi.fn();
    const f = make({ onResize });
    drag(zone(f, side), -30, -30);
    expect(f.box()).toEqual(after);
    expect(onResize).toHaveBeenCalledExactlyOnceWith({ width: after.width, height: after.height });
  });

  it("stops at the area's edges, at the tab below and at the smallest size", () => {
    const f = make();
    drag(zone(f, "nw"), -2000, -2000);
    expect(f.box()).toEqual({ left: EDGE, top: EDGE, width: 678, height: 568 });
    drag(zone(f, "se"), 2000, 2000);
    expect(f.box()).toEqual({ left: EDGE, top: EDGE, width: W - 2 * INSET, height: 568 });
    drag(zone(f, "nw"), 2000, 2000);
    expect(f.box()).toEqual({ left: EDGE + W - 2 * INSET - 280, top: 576 - 240, width: 280, height: 240 });
    drag(zone(f, "s"), 0, -2000);
    expect(f.box()).toMatchObject({ top: 336, height: 240 });
  });

  it("is pulled from where it was dragged to, and its bottom comes up but not past the tab", () => {
    const f = make();
    drag(f.panel.head, -100, -50);
    drag(zone(f, "se"), 40, 20);
    expect(f.box()).toEqual({ left: 214, top: 86, width: 412, height: 460 });
    drag(zone(f, "s"), 0, 500);
    expect(f.box()).toMatchObject({ top: 86, height: 490 });
  });

  it("is its normal size above the tab again after a double click on any zone", () => {
    const onResize = vi.fn();
    const f = make({ size: { width: 500, height: 300 }, onResize });
    drag(f.panel.head, -100, -50);
    zone(f, "e").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(f.box()).toEqual({ left: 314, top: 136, width: 372, height: 440 });
    expect(onResize).toHaveBeenLastCalledWith({ width: 372, height: 440 });
  });

  it("keeps frames out of the pointer's way while a zone is pulled", () => {
    const f = make();
    pull(zone(f, "e"), 10, 0);
    expect(document.body.classList.contains("is-grabbing")).toBe(true);
    point(zone(f, "e"), "pointerup", 510, 300, 0);
    expect(document.body.classList.contains("is-grabbing")).toBe(false);
  });

  it("has one Tab stop for it, and no zones in a narrow parent", () => {
    const f = make();
    expect(f.el.querySelectorAll("button.hel-floating-resize")).toHaveLength(1);
    expect(f.el.querySelector(".hel-floating-grips button, .hel-floating-grips [tabindex]")).toBeNull();
    expect(f.el.querySelectorAll(".hel-floating-grip")).toHaveLength(8);
    expect(designSystemCss()).toMatch(/max-width: 480px\) \{[\s\S]*?\.hel-floating > \.hel-floating-grips \{ display: none; \}/);
  });
});

it("rings the whole panel while the focus is in it, and gives a list line in a message box room for its marker", () => {
  const css = designSystemCss();
  expect(css).toMatch(/\.hel-floating-panel:focus-within \{[^}]*var\(--hel-ring-focus\)/);
  expect(css).toMatch(/\.hel-composer-host \.cm-editor \.cm-line\.hmd-hang, [^{]*\.hel-markdown-field \.cm-editor \.cm-line\.hmd-hang \{ padding-inline-start: var\(--list-hang\); \}/);
});
