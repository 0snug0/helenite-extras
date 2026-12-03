import { afterEach, describe, expect, it, vi } from "vitest";
import { toc } from "../src";
import { designSystemCss } from "./ds-css";

const host = () => document.body.appendChild(document.createElement("div"));
const ITEMS = [
  { id: "brief", text: "Brief" },
  { id: "who", text: "Who they are", level: 2 },
  { id: "notes", text: "My notes" },
];
const entries = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(".hel-toc-item")];
const ticks = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(".hel-toc-tick")];

afterEach(() => {
  document.body.innerHTML = "";
});

describe("toc", () => {
  it("is a nav named by its title, with a button per entry and a tick per entry", () => {
    const t = toc(host(), { items: ITEMS });
    expect(t.el.tagName).toBe("NAV");
    expect(t.el.getAttribute("aria-label")).toBe("Contents");
    expect([...t.el.classList]).toEqual(expect.arrayContaining(["hel-toc", "is-panel"]));
    expect(entries(t.el).map((e) => e.textContent)).toEqual(["Brief", "Who they are", "My notes"]);
    expect(entries(t.el).every((e) => e.tagName === "BUTTON" && e.getAttribute("type") === "button")).toBe(true);
    expect(entries(t.el)[1].style.getPropertyValue("--hel-toc-depth")).toBe("1");
    expect(ticks(t.el)).toHaveLength(3);
    expect(t.el.querySelector(".hel-toc-ticks")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("marks the active entry and its tick, and moves the mark", () => {
    const t = toc(host(), { items: ITEMS, active: "who" });
    expect(entries(t.el)[1].getAttribute("aria-current")).toBe("location");
    expect(ticks(t.el)[1].classList.contains("is-active")).toBe(true);
    t.setActive("notes");
    expect(entries(t.el)[1].hasAttribute("aria-current")).toBe(false);
    expect(entries(t.el)[2].classList.contains("is-active")).toBe(true);
    expect(ticks(t.el)[2].classList.contains("is-active")).toBe(true);
    t.setActive(null);
    expect(t.el.querySelectorAll(".is-active")).toHaveLength(0);
  });

  it("calls onSelect with the entry's id", () => {
    const onSelect = vi.fn();
    const t = toc(host(), { items: ITEMS, onSelect });
    entries(t.el)[2].click();
    expect(onSelect).toHaveBeenCalledWith("notes");
  });

  it("folds the panel from its head, by itself or through onCollapse", () => {
    const t = toc(host(), { items: ITEMS });
    const toggle = t.el.querySelector<HTMLElement>(".hel-toc-toggle")!;
    const list = t.el.querySelector<HTMLElement>(".hel-toc-list")!;
    expect(toggle.getAttribute("aria-controls")).toBe(list.id);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    toggle.click();
    expect(list.hidden).toBe(true);
    expect(t.el.classList.contains("is-collapsed")).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    const onCollapse = vi.fn();
    const asked = toc(host(), { items: ITEMS, collapsed: true, onCollapse });
    asked.el.querySelector<HTMLElement>(".hel-toc-toggle")!.click();
    expect(onCollapse).toHaveBeenCalledWith(false);
    expect(asked.el.querySelector<HTMLElement>(".hel-toc-list")!.hidden).toBe(true);
    asked.setCollapsed(false);
    expect(asked.el.querySelector<HTMLElement>(".hel-toc-list")!.hidden).toBe(false);
  });

  it("has a hide button in the panel and a show button in the ticks' list, only when asked", () => {
    expect(toc(host(), { items: ITEMS }).el.querySelector(".hel-button")).toBeNull();
    const onHide = vi.fn(), onShow = vi.fn();
    const t = toc(host(), { items: ITEMS, onHide, onShow });
    const hide = t.el.querySelector<HTMLElement>(".hel-toc-head .hel-button")!;
    expect(hide.getAttribute("aria-label")).toBe("Hide contents");
    hide.click();
    expect(onHide).toHaveBeenCalled();
    t.setVariant("ticks");
    expect(t.el.classList.contains("is-ticks")).toBe(true);
    expect(t.el.querySelector(".hel-toc-toggle")).toBeNull();
    const show = t.el.querySelector<HTMLElement>(".hel-toc-head .hel-button")!;
    expect(show.getAttribute("aria-label")).toBe("Show contents");
    show.click();
    expect(onShow).toHaveBeenCalled();
  });

  it("keeps focus in the head: folding keeps the same toggle, and a new variant hands focus to its own button", () => {
    const t = toc(host(), { items: ITEMS, onHide: () => {}, onShow: () => {} });
    const toggle = t.el.querySelector<HTMLElement>(".hel-toc-toggle")!;
    toggle.focus();
    toggle.click();
    t.setVariant("panel");
    expect(t.el.querySelector(".hel-toc-toggle")).toBe(toggle);
    expect(document.activeElement).toBe(toggle);
    t.setVariant("ticks");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Show contents");
  });

  it("never hides the ticks' list: a folded panel turned to ticks still lists every entry", () => {
    const t = toc(host(), { items: ITEMS, collapsed: true });
    t.setVariant("ticks");
    expect(t.el.querySelector<HTMLElement>(".hel-toc-list")!.hidden).toBe(false);
    expect(t.el.classList.contains("is-collapsed")).toBe(false);
    t.setVariant("panel");
    expect(t.el.querySelector<HTMLElement>(".hel-toc-list")!.hidden).toBe(true);
  });

  it("draws new entries, and says so when there are none", () => {
    const t = toc(host(), { items: ITEMS, active: "brief", empty: "No component matches." });
    t.setItems([ITEMS[0]]);
    expect(entries(t.el)).toHaveLength(1);
    expect(entries(t.el)[0].classList.contains("is-active")).toBe(true);
    t.setItems([]);
    expect(t.el.querySelector(".hel-toc-empty")!.textContent).toBe("No component matches.");
    expect(ticks(t.el)).toHaveLength(0);
  });

  it("is styled with tokens only, shows the ticks' list on hover and focus, and keeps still under reduced motion", () => {
    const css = designSystemCss();
    const rules = css.split("\n").filter((l) => /\.hel-toc/.test(l));
    expect(rules.length).toBeGreaterThan(10);
    for (const r of rules) expect(r).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(css).toContain(".hel-toc.is-ticks:hover > .hel-toc-panel, .hel-toc.is-ticks:focus-within > .hel-toc-panel { opacity: 1; pointer-events: auto;");
    // see-through while hidden, never visibility: hidden, which would take its entries out of the Tab order
    expect(css).not.toMatch(/\.hel-toc[^{]*\{[^}]*visibility: hidden/);
    expect(css).toMatch(/prefers-reduced-motion[^}]*\.hel-toc-tick/);
  });
});
