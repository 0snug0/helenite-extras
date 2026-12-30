import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { board, peek, popover, type PeekHandle, type PeekOptions } from "../src";
import { PEEK_LEAVE, PEEK_WAIT } from "../src/peek";

/** happy-dom has no layout: the anchor's place, the peek's height and the window are given here. */
let box = { left: 100, top: 100, width: 240, height: 90 };
let peekHeight = 300;
const made: PeekHandle[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  box = { left: 100, top: 100, width: 240, height: 90 };
  peekHeight = 300;
  Object.defineProperty(window, "innerWidth", { value: 1000, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const r = this.classList.contains("hel-peek") ? { left: 0, top: 0, width: box.width, height: peekHeight } : box;
    return { ...r, x: r.left, y: r.top, right: r.left + r.width, bottom: r.top + r.height, toJSON: () => ({}) } as DOMRect;
  });
});
afterEach(() => {
  for (const p of made.splice(0)) p.destroy();
  document.body.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

const card = (html = "<span class=name>Garden</span>"): HTMLElement => {
  const el = document.createElement("div");
  el.innerHTML = html;
  document.body.append(el);
  return el;
};
const install = (el: HTMLElement, o: Partial<PeekOptions> = {}): PeekHandle => {
  const p = peek(el, { label: "Garden", draw: (b) => b.append("All tasks"), ...o });
  made.push(p);
  return p;
};
const over = (el: Element): void => void el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
const mouse = (el: Element, type: string): void => void el.dispatchEvent(new MouseEvent(type, { bubbles: type === "mousedown" || type === "click" }));
const key = (el: Element, k: string): void => void el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const shown = (): HTMLElement | null => document.querySelector<HTMLElement>(".hel-peek");
const rest = (el: Element, ms = PEEK_WAIT): void => {
  over(el);
  vi.advanceTimersByTime(ms);
};

describe("peek: opening and closing", () => {
  it("opens after a second's rest, over the anchor at its place and width, and leaves the anchor as it was", async () => {
    const el = card();
    const before = el.outerHTML;
    install(el);
    rest(el, PEEK_WAIT - 1);
    expect(shown()).toBeNull();
    vi.advanceTimersByTime(1);
    await Promise.resolve();
    const p = shown()!;
    expect(p.textContent).toBe("All tasks");
    expect([p.style.left, p.style.top, p.style.getPropertyValue("--hel-popover-width"), p.dataset.side]).toEqual(["100px", "100px", "240px", "bottom"]);
    expect(p.getAttribute("aria-label")).toBe("Garden");
    expect(el.outerHTML).toBe(before);
    expect(p.contains(document.activeElement)).toBe(false);
  });

  it("does not open when the pointer leaves first, or presses", () => {
    const el = card();
    install(el);
    rest(el, 900);
    mouse(el, "mouseleave");
    vi.advanceTimersByTime(PEEK_WAIT);
    expect(shown()).toBeNull();
    rest(el, 500);
    mouse(el, "mousedown");
    rest(el);
    expect(shown()).toBeNull();
    mouse(el, "mouseleave");
    rest(el);
    expect(shown()).not.toBeNull();
  });

  it("closes a quarter of a second after the pointer has left, and stays when it moves into the peek", () => {
    const el = card();
    install(el);
    rest(el);
    mouse(el, "mouseleave");
    vi.advanceTimersByTime(PEEK_LEAVE - 1);
    mouse(shown()!, "mouseenter");
    vi.advanceTimersByTime(2000);
    expect(shown()).not.toBeNull();
    mouse(shown()!, "mouseleave");
    vi.advanceTimersByTime(PEEK_LEAVE - 1);
    expect(shown()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(shown()).toBeNull();
  });

  it("closes on Escape, and stays closed until the pointer has left the anchor", () => {
    const el = card();
    const onClose = vi.fn();
    install(el, { onClose });
    rest(el);
    key(document.body, "Escape");
    expect(shown()).toBeNull();
    expect(onClose).toHaveBeenCalledWith("escape");
    rest(el, 5000);
    expect(shown()).toBeNull();
    mouse(el, "mouseleave");
    rest(el);
    expect(shown()).not.toBeNull();
  });

  it("closes when a scroll moves the anchor, not on a scroll elsewhere, and a moving anchor is no rest", () => {
    const el = card();
    install(el);
    rest(el);
    document.body.dispatchEvent(new Event("scroll"));
    expect(shown()).not.toBeNull();
    box = { ...box, top: 60 };
    document.body.dispatchEvent(new Event("scroll"));
    expect(shown()).toBeNull();
    rest(el, 900);
    box = { ...box, top: 20 };
    vi.advanceTimersByTime(100);
    expect(shown()).toBeNull();
    vi.advanceTimersByTime(PEEK_WAIT);
    expect(shown()).not.toBeNull();
  });

  it("closes on a turn of the wheel over it, which is for the list under it", () => {
    const el = card();
    install(el);
    rest(el);
    shown()!.dispatchEvent(new Event("wheel", { bubbles: true }));
    expect(shown()).toBeNull();
  });

  it("stays while a menu opened from it is open", () => {
    const el = card();
    install(el);
    rest(el);
    const menu = card();
    menu.className = "menu";
    mouse(shown()!, "mouseleave");
    vi.advanceTimersByTime(2000);
    expect(shown()).not.toBeNull();
    menu.remove();
    vi.advanceTimersByTime(PEEK_LEAVE);
    expect(shown()).toBeNull();
  });
});

describe("peek: place", () => {
  const at = async (): Promise<(string | undefined)[]> => {
    const el = card();
    install(el);
    rest(el);
    await Promise.resolve();
    const p = shown()!;
    return [p.style.top, p.style.maxHeight, p.dataset.side];
  };
  it("grows upwards when there is no room below", async () => {
    box = { ...box, top: 700 };
    expect(await at()).toEqual(["490px", "", "top"]);
  });
  it("stays in the window when its list cuts the anchor at the window's edge", async () => {
    box = { ...box, top: 760 };
    expect(await at()).toEqual(["492px", "", "top"]);
    made.splice(0).forEach((p) => p.destroy());
    box = { ...box, top: -30 };
    expect(await at()).toEqual(["8px", "", "bottom"]);
  });
  it("grows both ways when neither side has room, and is cut to the window when taller", async () => {
    box = { ...box, top: 350 };
    peekHeight = 700;
    expect((await at())[0]).toBe("92px");
    made.splice(0).forEach((p) => p.destroy());
    peekHeight = 2000;
    expect(await at()).toEqual(["8px", "784px", "top"]);
  });
  it("opens beside the anchor with a title when asked", async () => {
    const el = card();
    install(el, { mode: "beside", width: 280 });
    rest(el);
    await Promise.resolve();
    expect(shown()!.style.top).toBe("196px");
    expect(shown()!.querySelector(".hel-popover-title")!.textContent).toBe("Garden");
  });
});

describe("peek: what else is there", () => {
  it("lets the hover of a button, and of what `except` names, win", () => {
    const el = card('<button>More</button><span class="clock"><i>2h</i></span><p>Text</p>');
    install(el, { except: ".clock" });
    for (const s of ["button", ".clock i"]) {
      rest(el.querySelector(s)!, 5000);
      expect(shown(), s).toBeNull();
    }
    rest(el.querySelector("p")!, 500);
    rest(el.querySelector("button")!, 5000);
    expect(shown()).toBeNull();
    rest(el.querySelector("p")!);
    expect(shown()).not.toBeNull();
  });

  it("is one with ui.popover: a rest never closes an open popover, and opening one closes the peek", () => {
    const el = card();
    install(el);
    const p = popover({ x: 0, y: 0 });
    rest(el);
    expect(shown()).toBeNull();
    p.close();
    rest(el);
    expect(shown()).not.toBeNull();
    const q = popover({ x: 0, y: 0 });
    expect(shown()).toBeNull();
    q.close();
  });

  it("opens at once from a trigger: a click keeps to it, Enter moves the focus in and Escape gives it back", () => {
    const el = card("<span class=count>1 / 7</span>");
    const count = el.querySelector<HTMLElement>(".count")!;
    const opened = vi.fn();
    el.addEventListener("click", opened);
    install(el, { triggers: [count], focus: ".b", draw: (b) => { b.innerHTML = '<button class="a"></button><button class="b"></button>'; } });
    expect([count.tabIndex, count.getAttribute("role"), count.getAttribute("aria-expanded")]).toEqual([0, "button", "false"]);
    mouse(count, "mousedown");
    mouse(count, "click");
    expect(shown()).not.toBeNull();
    expect(opened).not.toHaveBeenCalled();
    mouse(el, "mouseleave");
    vi.advanceTimersByTime(PEEK_LEAVE);
    rest(el); // the press that opened it does not hold back the next rest
    expect(shown()).not.toBeNull();
    key(document.body, "Escape");
    count.focus();
    key(count, "Enter");
    expect(document.activeElement!.className).toBe("b");
    expect(count.getAttribute("aria-expanded")).toBe("true");
    key(document.activeElement!, "Escape");
    expect(shown()).toBeNull();
    expect(document.activeElement).toBe(count);
    expect(count.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("peek: a view that draws itself again", () => {
  const draw = (words: string) => (b: HTMLElement): void => { b.innerHTML = `<button data-id="x">x</button><button data-id="y">${words}</button>`; };

  it("stays open on the new anchor, in the same element, with the new content, focus and scroll kept", async () => {
    const a = card();
    install(a, { id: "G-1", draw: draw("Working") });
    rest(a);
    const el = shown()!;
    const body = el.querySelector<HTMLElement>(".hel-popover-body")!;
    body.querySelector<HTMLElement>("[data-id=y]")!.focus();
    body.scrollTop = 40;
    a.remove();
    const b = card();
    const p = install(b, { id: "G-1", draw: draw("Done") });
    box = { ...box, top: 140 }; // put in place after the redraw
    await Promise.resolve();
    expect(shown()).toBe(el);
    expect(el.textContent).toContain("Done");
    expect((document.activeElement as HTMLElement).dataset.id).toBe("y");
    expect(body.scrollTop).toBe(40);
    expect(el.style.top).toBe("140px");
    expect(p.isOpen()).toBe(true);
    // The scroll event of a scroll position put back is not a scroll by the user.
    document.body.dispatchEvent(new Event("scroll"));
    expect(shown()).toBe(el);
    mouse(el, "mouseleave");
    vi.advanceTimersByTime(PEEK_LEAVE);
    expect(shown()).toBeNull();
  });

  it("goes on waiting on the new anchor", () => {
    const a = card();
    install(a, { id: "G-1" });
    rest(a, 700);
    a.remove();
    const b = card();
    install(b, { id: "G-1" });
    rest(b, 299);
    expect(shown()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(shown()).not.toBeNull();
  });

  it("stays closed on the new anchor after Escape, until the pointer is seen elsewhere", () => {
    const a = card();
    install(a, { id: "G-1" });
    rest(a);
    key(document.body, "Escape");
    a.remove();
    const b = card();
    install(b, { id: "G-1" });
    rest(b, 3000);
    expect(shown()).toBeNull();
    over(document.body);
    rest(b);
    expect(shown()).not.toBeNull();
  });

  it("does not move to the same thing in another view, and closes with an anchor that is gone", async () => {
    const a = card();
    const first = install(a, { id: "G-1" });
    rest(a);
    install(card(), { id: "G-1" });
    expect(first.isOpen()).toBe(true);
    a.remove();
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 0));
    expect(shown()).toBeNull();
  });
});

describe("peek: drags", () => {
  const dnd = (type: string): DragEvent => new DragEvent(type, { bubbles: true, dataTransfer: Object.assign(new DataTransfer(), { setDragImage: vi.fn() }) });

  it("closes when a drag starts somewhere else", () => {
    const el = card();
    install(el);
    rest(el);
    card().dispatchEvent(dnd("dragstart"));
    expect(shown()).toBeNull();
  });

  it("a drag that starts on it moves the card under it, and gives it the end", () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();
    const el = board(document.body, { onDrop: () => {}, onDragStart, onDragEnd }).lane({ id: "l", label: "L" }).card({ id: "G-1", title: "Garden" }).el;
    const onClose = vi.fn();
    const p = install(el, { onClose });
    rest(el);
    const panel = shown()!;
    expect(panel.getAttribute("draggable")).toBe("true");
    panel.dispatchEvent(dnd("dragstart"));
    expect(onDragStart).toHaveBeenCalledWith("G-1");
    expect(p.isOpen()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    // In the page, unseen, until the drag is over: a browser reports no end for a source that is gone.
    expect(panel.isConnected && panel.classList.contains("is-carried")).toBe(true);
    panel.dispatchEvent(dnd("dragend"));
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(shown()).toBeNull();
  });
});
