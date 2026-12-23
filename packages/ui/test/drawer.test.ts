import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawer, type DrawerHandle, type DrawerOptions } from "../src";

const html = document.documentElement;
const opened: DrawerHandle[] = [];
const open = (o: Partial<DrawerOptions> = {}): DrawerHandle => {
  const d = drawer({ label: "Mara Voss", onClose: () => {}, ...o });
  opened.push(d);
  return d;
};
let app: HTMLElement;
let name: HTMLButtonElement;

beforeEach(() => {
  document.body.innerHTML = `<div id="app"><button>Mara</button></div>`;
  app = document.getElementById("app")!;
  name = app.querySelector("button")!;
});
afterEach(() => {
  for (const d of opened.splice(0)) d.destroy();
  html.removeAttribute("style");
  delete html.dataset.placement;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Every element gets the width the test sets (happy-dom lays nothing out); the ResizeObservers fire when told. */
function pane(initial: number) {
  let w = initial;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => w);
  const live = new Set<() => void>();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { cb(0); return 0; });
  vi.stubGlobal("ResizeObserver", class {
    constructor(private cb: () => void) {}
    observe() { live.add(this.cb); }
    disconnect() { live.delete(this.cb); }
  });
  return { live, resize: (n: number) => { w = n; for (const f of [...live]) f(); } };
}
const key = (el: Element, k: string, o: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...o });
  el.dispatchEvent(e);
  return e;
};
const control = (parent: HTMLElement, text: string): HTMLButtonElement => {
  const b = document.createElement("button");
  b.textContent = text;
  parent.append(b);
  return b;
};

describe("drawer: beside or covering", () => {
  it.each([[759, false], [760, true], [1200, true]])("in a pane of %i px, beside is %s", (width, beside) => {
    pane(width);
    const d = open();
    expect(d.beside).toBe(beside);
    expect(d.el.parentElement).toBe(document.body);
    expect(d.el.dataset.layout).toBe(beside ? "beside" : "cover");
    expect(d.el.getAttribute("role")).toBe("dialog");
    expect(d.el.getAttribute("aria-label")).toBe("Mara Voss");
    expect(d.el.getAttribute("aria-modal")).toBe(beside ? null : "true");
    expect(html.style.paddingRight).toBe(beside ? "400px" : "");
    expect(app.hasAttribute("inert")).toBe(!beside);
    expect(document.activeElement).toBe(d.el);
  });

  it("takes its own width and besideFrom", () => {
    pane(600);
    const d = open({ width: 280, besideFrom: 500 });
    expect(d.beside).toBe(true);
    expect(html.style.paddingRight).toBe("280px");
    expect(d.el.style.getPropertyValue("--hel-drawer-width")).toBe("280px");
  });

  it("switches down at 759 and up at 776, keeping the content, its scroll and the focus", () => {
    const { resize } = pane(1200);
    const d = open();
    const b = control(d.body, "In the drawer");
    d.body.scrollTop = 90;
    b.focus();
    resize(760);
    expect(d.beside).toBe(true);
    resize(759);
    expect(d.beside).toBe(false);
    expect(app.hasAttribute("inert")).toBe(true);
    expect(html.style.paddingRight).toBe("");
    resize(775);
    expect(d.beside).toBe(false);
    resize(776);
    expect(d.beside).toBe(true);
    expect(app.hasAttribute("inert")).toBe(false);
    expect(html.style.paddingRight).toBe("400px");
    expect(d.body.firstChild).toBe(b);
    expect(d.body.scrollTop).toBe(90);
    expect(document.activeElement).toBe(b);
  });

  it("takes the focus from a page it comes to cover, but not from a popover", () => {
    const { resize } = pane(1200);
    const d = open();
    name.focus();
    resize(500);
    expect(document.activeElement).toBe(d.el);
    resize(1200);
    const popover = document.createElement("div");
    popover.className = "hel-popover";
    document.body.append(popover);
    const inside = control(popover, "In the popover");
    inside.focus();
    resize(500);
    expect(document.activeElement).toBe(inside);
    expect(popover.hasAttribute("inert")).toBe(false);
  });

  it("a click on the page does not close it", () => {
    pane(1200);
    const onClose = vi.fn();
    open({ onClose });
    name.click();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("in a note, <html> is at least as tall as the drawer's own content", () => {
    pane(700);
    html.dataset.placement = "embed";
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.className === "hel-drawer-head" ? 40 : 600;
    });
    const d = open();
    expect(html.style.minHeight).toBe("640px");
    d.destroy();
    expect(html.style.minHeight).toBe("");
  });

  it("slides on opening only", () => {
    pane(1200);
    const d = open();
    expect(d.el.classList.contains("is-opening")).toBe(true);
    d.el.dispatchEvent(new Event("animationend"));
    expect(d.el.classList.contains("is-opening")).toBe(false);
    expect(open().el.classList.contains("is-opening")).toBe(false); // it replaces one already there
  });
});

describe("drawer: keys", () => {
  it("Escape inside it calls onClose and goes no further, and the drawer stays until destroy", () => {
    pane(1200);
    const onClose = vi.fn();
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    const d = open({ onClose });
    const e = key(control(d.body, "x"), "Escape");
    document.removeEventListener("keydown", outer);
    expect(onClose).toHaveBeenCalledOnce();
    expect(e.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
    expect(d.el.isConnected).toBe(true);
    key(name, "Escape");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("leaves an Escape its content used, or one of an input method", () => {
    pane(1200);
    const onClose = vi.fn();
    const d = open({ onClose });
    const b = control(d.body, "x");
    b.addEventListener("keydown", (e) => e.preventDefault(), { once: true });
    key(b, "Escape");
    key(b, "Escape", { isComposing: true });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps Tab inside while it covers the page, at both ends", () => {
    pane(380);
    const d = open();
    const first = control(d.head, "First");
    const middle = control(d.body, "Middle");
    const last = control(d.body, "Last");
    control(d.body, "Hidden").hidden = true;
    const press = (from: HTMLElement, shiftKey = false): [boolean, Element | null] => {
      from.focus();
      return [key(from, "Tab", { shiftKey }).defaultPrevented, document.activeElement];
    };
    expect(press(last)).toEqual([true, first]);
    expect(press(first, true)).toEqual([true, last]);
    expect(press(d.el, true)).toEqual([true, last]);
    expect(press(d.el)[0]).toBe(false); // the browser goes to the first
    expect(press(middle)[0]).toBe(false);
    expect(press(middle, true)[0]).toBe(false);
  });

  it("holds Tab when there is nothing to go to, and leaves it alone beside the page", () => {
    const { resize } = pane(380);
    const d = open();
    expect(key(d.el, "Tab").defaultPrevented).toBe(true);
    resize(1200);
    expect(key(d.el, "Tab").defaultPrevented).toBe(false);
  });
});

describe("drawer: what it leaves behind", () => {
  it("destroy removes all it added, twice over", () => {
    const { live, resize } = pane(380);
    const d = open();
    d.destroy();
    d.destroy();
    expect(d.el.isConnected).toBe(false);
    expect(app.hasAttribute("inert")).toBe(false);
    expect(html.getAttribute("style") ?? "").toBe("");
    expect(live.size).toBe(0);
    resize(1200);
    expect(html.style.paddingRight).toBe("");
  });

  it("puts back the padding and the inert that were there", () => {
    const { resize } = pane(1200);
    html.style.setProperty("padding-right", "12px", "important");
    const old = document.createElement("div");
    old.setAttribute("inert", "");
    document.body.append(old);
    const d = open();
    resize(400);
    expect(html.style.paddingRight).toBe("12px");
    resize(1200);
    d.destroy();
    expect(html.style.paddingRight).toBe("12px");
    expect(html.style.getPropertyPriority("padding-right")).toBe("important");
    expect(old.hasAttribute("inert")).toBe(true);
    expect(app.hasAttribute("inert")).toBe(false);
  });

  it.each([["first", 0], ["second", 1]])("a second replaces the first without its onClose; destroying the %s first leaves nothing", (_, i) => {
    const { live } = pane(1200);
    const onClose = vi.fn();
    const both = [open({ onClose }), open({ width: 300 })];
    expect(onClose).not.toHaveBeenCalled();
    expect(document.querySelectorAll(".hel-drawer")).toHaveLength(1);
    both[i]!.destroy();
    if (i === 0) expect(html.style.paddingRight).toBe("300px");
    both[1 - i]!.destroy();
    expect(document.querySelectorAll(".hel-drawer")).toHaveLength(0);
    expect(html.getAttribute("style") ?? "").toBe("");
    expect(live.size).toBe(0);
  });
});

describe("drawer: in a plugin's view", () => {
  const view = (): { leaf: HTMLElement; header: HTMLElement; page: HTMLElement } => {
    document.body.innerHTML = `<div class="workspace"><div class="leaf"><div class="view-header"></div><div class="view-content"><button>x</button></div></div></div>`;
    const leaf = document.querySelector<HTMLElement>(".leaf")!;
    return { leaf, header: leaf.children[0] as HTMLElement, page: leaf.children[1] as HTMLElement };
  };

  it("throws without `page`, leaving nothing", () => {
    pane(1200);
    view();
    expect(() => drawer({ label: "x", onClose: () => {} })).toThrow(/page/);
    expect(document.querySelector(".hel-drawer")).toBeNull();
  });

  it("stays in that view: beside its content, or over it with only that inert", () => {
    const { resize } = pane(1200);
    const { leaf, header, page } = view();
    const d = open({ page });
    expect(d.el.parentElement).toBe(leaf);
    expect(page.style.marginRight).toBe("400px");
    expect(html.style.paddingRight).toBe("");
    resize(400);
    expect(page.style.marginRight).toBe("");
    expect(page.hasAttribute("inert")).toBe(true);
    expect(header.hasAttribute("inert")).toBe(false);
    d.destroy();
    expect(page.hasAttribute("inert")).toBe(false);
    expect(leaf.getAttribute("style") ?? "").toBe("");
    expect(page.getAttribute("style") ?? "").toBe("");
  });

  it("two views each have their own", () => {
    pane(1200);
    const { leaf, page } = view();
    const other = leaf.cloneNode(true) as HTMLElement;
    leaf.after(other);
    open({ page });
    open({ page: other.children[1] as HTMLElement });
    expect(document.querySelectorAll(".hel-drawer")).toHaveLength(2);
  });
});
