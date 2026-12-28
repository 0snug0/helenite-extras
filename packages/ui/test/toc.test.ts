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

  it("draws a dot with a label on a marked entry", () => {
    const t = toc(host(), { items: [ITEMS[0], { ...ITEMS[2], dot: { label: "New" } }] });
    const [plain, marked] = entries(t.el);
    expect(plain.querySelector(".hel-status-dot")).toBeNull();
    const dot = marked.querySelector(".hel-status-dot.is-accent")!;
    expect([dot.getAttribute("role"), dot.getAttribute("aria-label")]).toEqual(["img", "New"]);
    expect(marked.classList.contains("has-dot")).toBe(true);
    t.setItems(ITEMS);
    expect(t.el.querySelector(".hel-status-dot")).toBeNull();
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

  describe("groups", () => {
    const GROUPED = [
      { id: "sessions", text: "Sessions", group: true },
      { id: "chat", text: "Chat", level: 2 },
      { id: "agents", text: "Reusable agents", level: 2 },
      { id: "note", text: "In the note", group: true },
      { id: "questions", text: "Questions", level: 2 },
      { id: "voice", text: "Voice" },
    ];
    const row = (el: HTMLElement, id: string) => el.querySelector<HTMLButtonElement>(`.hel-toc-item[data-id="${id}"]`)!;
    const shown = (el: HTMLElement) => entries(el).filter((e) => !e.parentElement!.hidden).map((e) => e.dataset.id);

    it("draws a group row with a chevron and aria-expanded, and folds the deeper entries under it", () => {
      const onSelect = vi.fn(), onGroupToggle = vi.fn();
      const t = toc(host(), { items: GROUPED, onSelect, onGroupToggle });
      const group = row(t.el, "sessions");
      expect(group.classList.contains("is-group")).toBe(true);
      expect(group.querySelector(".hel-toc-group-chevron")).not.toBeNull();
      expect(group.getAttribute("aria-expanded")).toBe("true");
      expect(row(t.el, "chat").hasAttribute("aria-expanded")).toBe(false);
      group.click();
      expect(group.getAttribute("aria-expanded")).toBe("false");
      expect(shown(t.el)).toEqual(["sessions", "note", "questions", "voice"]);
      expect(onGroupToggle).toHaveBeenCalledWith("sessions", true);
      expect(onSelect).not.toHaveBeenCalled();
      group.click();
      expect(shown(t.el)).toHaveLength(6);
      expect(onGroupToggle).toHaveBeenLastCalledWith("sessions", false);
    });

    it("starts with the groups asked for folded, and takes a new set", () => {
      const t = toc(host(), { items: GROUPED, collapsedGroups: ["note"] });
      expect(shown(t.el)).toEqual(["sessions", "chat", "agents", "note", "voice"]);
      expect(row(t.el, "note").getAttribute("aria-expanded")).toBe("false");
      t.setCollapsedGroups(["sessions"]);
      expect(shown(t.el)).toEqual(["sessions", "note", "questions", "voice"]);
      t.setItems(GROUPED.slice(0, 3));
      expect(shown(t.el)).toEqual(["sessions"]);
    });

    it("keeps the group holding the active entry open, and does not fold it on a click", () => {
      const onGroupToggle = vi.fn();
      const t = toc(host(), { items: GROUPED, active: "agents", collapsedGroups: ["sessions", "note"], onGroupToggle });
      expect(row(t.el, "sessions").getAttribute("aria-expanded")).toBe("true");
      expect(shown(t.el)).toEqual(["sessions", "chat", "agents", "note", "voice"]);
      row(t.el, "sessions").click();
      expect(row(t.el, "sessions").getAttribute("aria-expanded")).toBe("true");
      expect(onGroupToggle).not.toHaveBeenCalled();
      t.setActive("questions");
      expect(shown(t.el)).toEqual(["sessions", "note", "questions", "voice"]);
      expect(row(t.el, "questions").getAttribute("aria-current")).toBe("location");
    });

    it("folds a group inside a group with it, and keeps both open for an active entry", () => {
      const nested = [
        { id: "a", text: "A", group: true },
        { id: "b", text: "B", level: 2, group: true },
        { id: "c", text: "C", level: 3 },
        { id: "d", text: "D", level: 2 },
        { id: "e", text: "E" },
      ];
      const t = toc(host(), { items: nested, collapsedGroups: ["b"] });
      expect(shown(t.el)).toEqual(["a", "b", "d", "e"]);
      t.setCollapsedGroups(["a"]);
      expect(shown(t.el)).toEqual(["a", "e"]);
      t.setCollapsedGroups(["a", "b"]);
      t.setActive("c");
      expect(shown(t.el)).toEqual(["a", "b", "c", "d", "e"]);
    });

    it("opens with the right arrow and folds with the left, as a tree does", () => {
      const onGroupToggle = vi.fn();
      const t = toc(host(), { items: GROUPED, onGroupToggle });
      const group = row(t.el, "note");
      const key = (k: string) => group.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
      key("ArrowRight"); // already open
      expect(onGroupToggle).not.toHaveBeenCalled();
      key("ArrowLeft");
      expect(group.getAttribute("aria-expanded")).toBe("false");
      key("ArrowLeft");
      expect(onGroupToggle).toHaveBeenCalledTimes(1);
      key("ArrowRight");
      expect(group.getAttribute("aria-expanded")).toBe("true");
      expect(group.tagName).toBe("BUTTON"); // Enter and Space are the button's own
    });

    it("folds nothing in the ticks: every entry is listed and a group row is a plain label", () => {
      const onGroupToggle = vi.fn();
      const t = toc(host(), { items: GROUPED, variant: "ticks", collapsedGroups: ["sessions"], onGroupToggle });
      expect(shown(t.el)).toHaveLength(6);
      expect(ticks(t.el)).toHaveLength(6);
      expect(row(t.el, "sessions").hasAttribute("aria-expanded")).toBe(false);
      expect(row(t.el, "sessions").disabled).toBe(true);
      row(t.el, "sessions").click();
      expect(onGroupToggle).not.toHaveBeenCalled();
      t.setVariant("panel");
      expect(shown(t.el)).toEqual(["sessions", "note", "questions", "voice"]);
      expect(row(t.el, "sessions").disabled).toBe(false);
    });

    it("turns the chevron of a folded group and hides it in the ticks", () => {
      const css = designSystemCss();
      expect(css).toContain('.hel-toc-item.is-group[aria-expanded="false"] > .hel-toc-group-chevron svg { transform: rotate(-90deg); }');
      expect(css).toContain(".hel-toc.is-ticks .hel-toc-group-chevron { display: none; }");
      expect(css).toContain(".hel-toc-list > li[hidden] { display: none; }");
    });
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
