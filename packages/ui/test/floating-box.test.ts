import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { floatingBox, floatingButton, type FloatingBoxOptions } from "../src";
import { designSystemCss } from "./ds-css";

// happy-dom lays nothing out, so the boxes are placed here by the same sums as 06i-design-system-floating.css.
const W = 1000, INSET = 16, ABOVE = 24, EDGE = 8, HOME = 48;
let H = 600;
/** How tall the content is. */
let content = 300;
const clamp = (least: number, v: number, most: number) => Math.max(least, Math.min(v, most));

const host = () => document.body.appendChild(document.createElement("div"));
function make(o: Partial<FloatingBoxOptions> = {}, parent = host()) {
  const f = floatingBox(parent, { title: "Add a ticket", icon: "ticket-plus", ...o });
  const px = (name: string) => parseFloat(f.box.style.getPropertyValue(name)) || 0;
  const width = () => Math.min(px("--hel-floating-width") || 560, W - 2 * INSET);
  const height = () => (f.box.hidden ? 0 : Math.min(f.box.classList.contains("is-sized") ? px("--hel-floating-height") : content, H - ABOVE - EDGE));
  const left = () => clamp(EDGE, (W - width()) / 2 + px("--hel-floating-dx"), W - EDGE - width());
  const top = () => Math.max(EDGE, HOME - px("--hel-floating-dy") - px("--hel-floating-lift"));
  const lay = (el: HTMLElement, boxes: Record<string, () => number>) => {
    for (const [k, get] of Object.entries(boxes)) Object.defineProperty(el, k, { configurable: true, get });
  };
  lay(f.el, { clientWidth: () => W, clientHeight: () => H });
  lay(f.box, { offsetWidth: width, offsetHeight: height, offsetLeft: left, offsetTop: top });
  return { ...f, parent, head: f.box.querySelector<HTMLElement>(".hel-floating-head")!, at: () => ({ left: left(), top: top(), width: width(), height: height() }) };
}
const point = (el: Element, type: string, x: number, y: number, buttons = 1) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, buttons, clientX: x, clientY: y }));
const drag = (el: Element, x: number, y: number) => {
  point(el, "pointerdown", 500, 300);
  point(el, "pointermove", 500 + x / 2, 300 + y / 2);
  point(el, "pointermove", 500 + x, 300 + y);
  point(el, "pointerup", 500 + x, 300 + y, 0);
};
const esc = (el: Element) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
const act = (f: { box: HTMLElement }, name: string) => f.box.querySelector<HTMLElement>(`[data-action="${name}"]`)!;

beforeEach(() => {
  H = 600;
  content = 300;
});
afterEach(() => void (document.body.innerHTML = ""));

describe("moving and resizing", () => {
  it("opens in the middle as tall as its content, goes anywhere inside the parent, and back on a double click", () => {
    const f = make();
    expect(f.at()).toEqual({ left: 220, top: HOME, width: 560, height: 300 });
    drag(f.head, -100, 90);
    expect(f.at()).toMatchObject({ left: 120, top: 138 });
    drag(f.head, 2000, 2000);
    expect(f.at()).toMatchObject({ left: W - EDGE - 560, top: H - ABOVE - 300 });
    drag(f.head, -2000, -2000);
    expect(f.at()).toMatchObject({ left: EDGE, top: EDGE });
    f.head.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(f.at()).toMatchObject({ left: 220, top: HOME });
  });

  it("rises when its content grows past the bottom, and comes down again after", () => {
    const f = make();
    drag(f.head, 0, 2000);
    expect(f.at().top).toBe(276);
    content = 500;
    f.restore();
    f.minimize();
    f.restore();
    expect(f.at().top).toBe(H - ABOVE - 500);
    content = 300;
    f.minimize();
    f.restore();
    expect(f.at().top).toBe(276);
  });

  it("is dragged from where a grown box stands", () => {
    const f = make();
    drag(f.head, 0, 2000);
    content = 500;
    f.minimize();
    f.restore();
    drag(f.head, 0, -20);
    expect(f.at().top).toBe(56);
  });

  it("is resized by a side or corner with the others in place, and gives its size back as null on a double click", () => {
    const onResize = vi.fn();
    const f = make({ onResize });
    const zone = (side: string) => f.el.querySelector(`.hel-floating-grip.is-${side}`)!;
    drag(zone("nw"), -40, -20);
    expect(f.at()).toEqual({ left: 180, top: 28, width: 600, height: 320 });
    expect(onResize).toHaveBeenLastCalledWith({ width: 600, height: 320 });
    drag(zone("e"), 30, 90);
    expect(f.at()).toEqual({ left: 180, top: 28, width: 630, height: 320 });
    drag(zone("s"), 90, 50);
    expect(f.at()).toEqual({ left: 180, top: 28, width: 630, height: 370 });
    drag(zone("s"), 0, 2000);
    expect(f.at()).toMatchObject({ top: 28, height: H - ABOVE - 28 });
    zone("n").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(onResize).toHaveBeenLastCalledWith(null);
    expect(f.at()).toEqual({ left: 220, top: HOME, width: 560, height: 300 });
    expect(make({ size: { width: 480, height: 400 } }).at()).toMatchObject({ width: 480, height: 400 });
  });

  it("is not made taller by a pull that does not ask for it, though shorter than the smallest", () => {
    content = 180;
    const f = make();
    drag(f.el.querySelector(".hel-floating-grip.is-w")!, -20, 0);
    expect(f.at()).toEqual({ left: 200, top: HOME, width: 580, height: 180 });
    drag(f.el.querySelector(".hel-floating-grip.is-s")!, 0, -50);
    expect(f.at()).toMatchObject({ top: HOME, height: 180 });
  });
});

describe("minimizing", () => {
  it("shows its tab only while minimized, and comes back in place with what was in it", async () => {
    const seen: string[] = [];
    const f = make({ onMinimize: () => seen.push("minimize"), onRestore: () => seen.push("restore"), onClose: () => seen.push("close") });
    const input = f.body.appendChild(document.createElement("input"));
    input.value = "typed";
    input.focus();
    expect([f.tab.hidden, f.tab.getAttribute("aria-label")]).toEqual([true, "Add a ticket"]);
    drag(f.head, -100, 50);
    await new Promise((r) => setTimeout(r, 1)); // the click that ends a drag is none
    act(f, "minimize").click();
    expect([f.box.hidden, f.tab.hidden, f.isMinimized()]).toEqual([true, false, true]);
    f.tabLabel("Export dialog");
    expect(f.tab.getAttribute("aria-label")).toBe("Export dialog");
    f.tab.click();
    expect([f.box.hidden, f.tab.hidden, input.value]).toEqual([false, true, "typed"]);
    expect(f.at()).toMatchObject({ left: 120, top: 98 });
    expect(document.activeElement).toBe(input);
    act(f, "close").click();
    expect([f.el.isConnected, f.parent.classList.contains("hel-floating-host")]).toEqual([false, false]);
    expect(seen).toEqual(["minimize", "restore", "close"]);
  });

  it("Escape in it minimizes or closes as the caller says, unless something in it used the key; elsewhere it does nothing", () => {
    let typed = true;
    const f = make({ onEscape: () => (typed ? "minimize" : "close") });
    const input = f.body.appendChild(document.createElement("input"));
    esc(document.body);
    const used = (e: Event) => e.preventDefault();
    input.addEventListener("keydown", used);
    esc(input);
    expect(f.isMinimized()).toBe(false);
    input.removeEventListener("keydown", used);
    esc(input);
    expect(f.isMinimized()).toBe(true);
    f.restore();
    typed = false;
    esc(input);
    expect(f.el.isConnected).toBe(false);
  });

  it("gives the focus back to where the user was", () => {
    const page = document.body.appendChild(document.createElement("button"));
    page.focus();
    const f = make();
    f.restore();
    expect(f.box.contains(document.activeElement)).toBe(true);
    f.minimize();
    expect(document.activeElement).toBe(page);
    page.remove();
    f.restore();
    f.minimize();
    expect(document.activeElement).toBe(f.tab);
  });
});

describe("beside a floating button", () => {
  it("its tab follows the button's, and stands in the middle when there is none", () => {
    const parent = host();
    const f = make({}, parent);
    const see = () => (f.tab.classList.contains("is-alone") ? "alone" : f.el.style.getPropertyValue("--hel-floating-at"));
    expect(see()).toBe("alone");
    const b = floatingButton(parent, { at: 20 });
    expect(see()).toBe("20");
    b.setAt(100);
    expect(see()).toBe("100");
    b.setShown(false);
    expect([see(), b.button.hidden]).toEqual(["alone", true]);
    b.setShown(true);
    expect(see()).toBe("100");
    b.destroy();
    expect([see(), parent.classList.contains("hel-floating-host")]).toEqual(["alone", true]);
  });

  it("goes to another parent, where it stands beside that one's button", () => {
    const f = make();
    const next = host();
    floatingButton(next, { at: 30 });
    f.moveTo(next);
    expect([f.el.parentElement === next, f.tab.classList.contains("is-alone"), f.el.style.getPropertyValue("--hel-floating-at")]).toEqual([true, false, "30"]);
  });

  it("the one last used lies on top", () => {
    const parent = host();
    const b = floatingButton(parent, { open: true });
    const f = make({}, parent);
    const top = () => [b.el, f.el].map((x) => x.classList.contains("is-front"));
    expect(top()).toEqual([false, true]);
    b.panel.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(top()).toEqual([true, false]);
    f.restore();
    expect(top()).toEqual([false, true]);
  });
});

it("a narrow parent is filled, whatever size was kept", () => {
  const css = designSystemCss();
  expect(css).toMatch(/@container hel-floating \(max-width: 480px\) \{\s*\.hel-floating-panel, \.hel-floating-box\.is-sized \{[^}]*height: auto/);
  expect(css).toMatch(/button\.hel-floating-button\[hidden\] \{ display: none/);
});
