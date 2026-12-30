import { afterEach, describe, expect, it, vi } from "vitest";
import { listGroup, listRow, setMenuRenderer } from "../src";
import type { MenuItemSpec } from "../src";

const host = () => document.body.appendChild(document.createElement("div"));
const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

afterEach(() => {
  setMenuRenderer(null);
  document.body.innerHTML = "";
});

describe("listRow", () => {
  it("lets sub take several lines only above 1 and with a sub", () => {
    const row = listRow(host(), { title: "A", sub: "text", subLines: 3 });
    expect(row.classList.contains("has-sub-lines")).toBe(true);
    expect(row.style.getPropertyValue("--hel-list-row-sub-lines")).toBe("3");
    for (const o of [{ sub: "text" }, { sub: "text", subLines: 1 }, { sub: "text", subLines: 1.9 }, { sub: "", subLines: 3 }, { subLines: 3 }]) {
      const plain = listRow(host(), { title: "B", ...o });
      expect(plain.classList.contains("has-sub-lines")).toBe(false);
      expect(plain.style.getPropertyValue("--hel-list-row-sub-lines")).toBe("");
    }
  });

  it("marks the parts of sub in subMatches, as text", () => {
    const row = listRow(host(), { title: "A", sub: "a <b> dark mode", subMatches: [[2, 5], [6, 10], [40, 50]] });
    const sub = row.querySelector(".hel-list-row-sub")!;
    expect(sub.textContent).toBe("a <b> dark mode");
    expect([...sub.querySelectorAll(".suggestion-highlight")].map((m) => m.textContent)).toEqual(["<b>", "dark"]);
    expect(sub.querySelector("b")).toBeNull();
  });

  it("takes its hover text from tooltip, else the title", () => {
    expect(listRow(host(), { title: "A" }).title).toBe("A");
    expect(listRow(host(), { title: "A", tooltip: "A. The whole line" }).title).toBe("A. The whole line");
  });

  it("draws the title, icon, dot, meta and tag, with is-active", () => {
    const row = listRow(host(), {
      title: "Fix the build",
      icon: "file-text",
      meta: "2m",
      tag: "new",
      active: true,
      dot: { tone: "warning", label: "Waiting for you", pulse: true },
    });
    expect(row.classList.contains("hel-list-row")).toBe(true);
    expect(row.classList.contains("is-active")).toBe(true);
    expect(row.querySelector(".hel-list-row-title")!.textContent).toBe("Fix the build");
    expect(row.querySelector<HTMLElement>(".hel-list-row-icon")!.dataset.icon).toBe("file-text");
    expect(row.querySelector(".hel-status-dot.is-warning.is-pulse")!.getAttribute("aria-label")).toBe("Waiting for you");
    expect(row.querySelector(".hel-list-row-meta")!.textContent).toBe("2m");
    expect(row.querySelector(".hel-list-row-tag")!.textContent).toBe("new");
    // Without obsidianClass it carries no Obsidian tree classes.
    expect(row.className).not.toMatch(/nav-file|tree-item/);
  });

  it("tones and spins the leading icon when asked, with an optional accessible label", () => {
    const running = listRow(host(), { title: "Drafting", icon: "loader-circle", iconTone: "accent", spin: true, iconLabel: "Running" });
    const icon = running.querySelector<HTMLElement>(".hel-list-row-icon")!;
    expect(icon.classList.contains("is-accent")).toBe(true);
    expect(icon.classList.contains("is-spinning")).toBe(true);
    expect(icon.getAttribute("role")).toBe("img");
    expect(icon.getAttribute("aria-label")).toBe("Running");
    const plain = listRow(host(), { title: "Default", icon: "file-text", iconTone: "default" }).querySelector<HTMLElement>(".hel-list-row-icon")!;
    expect(plain.className).toBe("hel-list-row-icon");
    expect(plain.hasAttribute("role")).toBe(false);
    const failed = listRow(host(), { title: "Broken", icon: "circle-x", iconTone: "danger" }).querySelector<HTMLElement>(".hel-list-row-icon")!;
    expect(failed.classList.contains("is-danger")).toBe(true);
    expect(failed.classList.contains("is-spinning")).toBe(false);
  });

  it("sub adds a second line, last in the row, and marks the row", () => {
    const row = listRow(host(), { title: "Chat", sub: "3h · feat-x", dot: { tone: "default", label: "Idle" } });
    expect(row.classList.contains("has-sub")).toBe(true);
    expect(row.classList.contains("has-dot")).toBe(true);
    expect(row.lastElementChild!.className).toBe("hel-list-row-sub");
    expect(row.lastElementChild!.textContent).toBe("3h · feat-x");
    expect(listRow(host(), { title: "Plain" }).classList.contains("has-sub")).toBe(false);
  });

  it("obsidianClass emits the file tree's classes", () => {
    const tree = listRow(host(), { title: "A", tag: "x", obsidianClass: "tree-item" });
    expect([...tree.classList]).toEqual(expect.arrayContaining(["tree-item-self", "is-clickable", "nav-file-title"]));
    expect(tree.querySelector(".hel-list-row-title")!.classList.contains("tree-item-inner")).toBe(true);
    expect(tree.querySelector(".hel-list-row-title")!.classList.contains("nav-file-title-content")).toBe(true);
    expect(tree.querySelector(".hel-list-row-tag")!.classList.contains("nav-file-tag")).toBe(true);
    expect(tree.parentElement!.classList.contains("nav-file")).toBe(false);
    const navHost = host();
    const nav = listRow(navHost, { title: "B", obsidianClass: "nav-file-title" });
    expect(nav.classList.contains("nav-file-title")).toBe(true);
    // A nav-file-title row sits in Obsidian's nav-file wrapper; a plain row goes straight into its parent.
    expect(nav.parentElement!.classList.contains("nav-file")).toBe(true);
    expect(nav.parentElement!.parentElement).toBe(navHost);
    const plainHost = host();
    expect(listRow(plainHost, { title: "C" }).parentElement).toBe(plainHost);
    expect(nav.classList.contains("tree-item-self")).toBe(false);
    expect(nav.querySelector(".nav-file-title-content")).not.toBeNull();
  });

  it("a badge sits after the title and before the meta; an action's id is its data-action", () => {
    const row = listRow(host(), {
      title: "Chat", meta: "2m", badge: { count: 2, tone: "danger", label: "waiting" },
      actions: [{ icon: "play", label: "Resume", id: "resume", onClick: () => {} }, { icon: "x", label: "Close", onClick: () => {} }],
    });
    const kids = [...row.children].map((c) => c.className.split(" ")[0]);
    expect(kids).toEqual(["hel-list-row-title", "hel-count-badge", "hel-list-row-meta", "hel-list-row-actions"]);
    expect(row.querySelector(".hel-count-badge")!.classList.contains("is-danger")).toBe(true);
    expect(row.querySelector(".hel-count-badge")!.textContent).toBe("22 waiting");
    expect([...row.querySelectorAll<HTMLElement>(".hel-list-row-action")].map((b) => b.dataset.action ?? null)).toEqual(["resume", null]);
    expect(listRow(host(), { title: "None", badge: { count: 0 } }).querySelector<HTMLElement>(".hel-count-badge")!.hidden).toBe(true);
  });

  it("status draws a toned badge with words and a tooltip, after the tag and before the count badge and meta", () => {
    const row = listRow(host(), {
      title: "PR", tag: "Draft", meta: "2m", badge: { count: 1 },
      status: { text: "Failing", tone: "danger", title: "1 of 4 checks failed" },
    });
    const kids = [...row.children].map((c) => c.className.split(" ")[0]);
    expect(kids).toEqual(["hel-list-row-title", "hel-list-row-tag", "hel-badge", "hel-count-badge", "hel-list-row-meta"]);
    const status = row.querySelector<HTMLElement>(".hel-list-row-status")!;
    expect(status.classList.contains("is-danger")).toBe(true);
    expect(status.textContent).toBe("Failing");
    expect(status.title).toBe("1 of 4 checks failed");
    // Without a title or tone: the words are the tooltip (a cut badge is still readable), in the default tone.
    const plain = listRow(host(), { title: "P", status: { text: "No CI" } }).querySelector<HTMLElement>(".hel-list-row-status")!;
    expect(plain.title).toBe("No CI");
    expect(plain.classList.contains("is-default")).toBe(true);
  });

  it("chips add a line after the sub line, each with its words as tooltip", () => {
    const row = listRow(host(), {
      title: "Issue", sub: "#1", dot: { tone: "default", label: "Open" }, actions: [{ icon: "x", label: "Close", onClick: () => {} }],
      chips: ["bug", { text: "urgent", tone: "danger", title: "Needs a fix today" }],
    });
    expect(row.classList.contains("has-chips")).toBe(true);
    expect([...row.children].map((c) => c.className.split(" ")[0])).toEqual(["hel-status-dot", "hel-list-row-title", "hel-list-row-sub", "hel-list-row-chips", "hel-list-row-actions"]);
    const chips = [...row.querySelectorAll<HTMLElement>(".hel-list-row-chips > .hel-chip")];
    expect(chips.map((c) => [c.textContent, c.title, c.classList[1]])).toEqual([["bug", "bug", "is-default"], ["urgent", "Needs a fix today", "is-danger"]]);
    expect(row.querySelector("button.hel-chip-remove")).toBeNull();
  });

  it("chips without a sub line still mark the row; none draws no line", () => {
    const row = listRow(host(), { title: "A", chips: ["x"], dot: { tone: "default", label: "Open" } });
    expect(row.classList.contains("has-chips")).toBe(true);
    expect(row.classList.contains("has-dot")).toBe(true);
    expect(row.classList.contains("has-sub")).toBe(false);
    const none = listRow(host(), { title: "B", chips: [] });
    expect(none.classList.contains("has-chips")).toBe(false);
    expect(none.querySelector(".hel-list-row-chips")).toBeNull();
  });

  it("four chips all show; five or more show three and count the rest, named in its tooltip", () => {
    const texts = (chips: string[]) => [...listRow(host(), { title: "A", chips }).querySelectorAll(".hel-chip")].map((c) => c.textContent);
    expect(texts(["a", "b", "c", "d"])).toEqual(["a", "b", "c", "d"]);
    expect(texts(["a", "b", "c", "d", "e"])).toEqual(["a", "b", "c", "+2"]);
    const row = listRow(host(), { title: "A", chips: ["a", "b", "c", "d", "e"] });
    const more = row.querySelector<HTMLElement>(".hel-list-row-chips-more")!;
    expect(more.title).toBe("d, e");
    expect(more.getAttribute("aria-label")).toBe(null);
  });

  it("a click or Enter runs onClick; an action runs its own handler and not the row's", () => {
    const onClick = vi.fn();
    const resume = vi.fn();
    const row = listRow(host(), { title: "A", onClick, actions: [{ icon: "play", label: "Resume", onClick: resume }] });
    expect(row.tabIndex).toBe(0);
    expect(row.getAttribute("role")).toBe("button");
    expect(listRow(host(), { title: "T", onClick, obsidianClass: "tree-item" }).getAttribute("role")).toBe("treeitem");
    row.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    key(row, "Enter");
    expect(onClick).toHaveBeenCalledTimes(2);
    const action = row.querySelector<HTMLButtonElement>(".hel-list-row-actions button[aria-label=Resume]")!;
    expect(row.style.getPropertyValue("--hel-list-row-action-count")).toBe(String(row.querySelectorAll(".hel-list-row-action").length));
    action.click();
    expect(resume).toHaveBeenCalledTimes(1);
    key(action, "Enter");
    expect(onClick).toHaveBeenCalledTimes(2);
    const plain = listRow(host(), { title: "B" });
    expect(plain.hasAttribute("tabindex")).toBe(false);
    expect(plain.hasAttribute("role")).toBe(false);
  });

  it("a right-click opens the menu through the installed renderer, built fresh each time", () => {
    const shown: { items: MenuItemSpec[]; at: unknown }[] = [];
    setMenuRenderer((items, at) => shown.push({ items, at }));
    let n = 0;
    const row = listRow(host(), { title: "A", menu: () => [{ title: `Item ${++n}`, onClick: () => {} }] });
    const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 6 });
    row.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(shown.map((s) => (s.items[0] as { title: string }).title)).toEqual(["Item 1", "Item 2"]);
    expect(shown[0].at).toBe(e);
  });
});

describe("listGroup", () => {
  it("a header with the title and count toggles the body; onToggle gets the new state", () => {
    const onToggle = vi.fn();
    const g = listGroup(host(), { title: "Today", count: 3, onToggle });
    expect(g.el.classList.contains("hel-list-group")).toBe(true);
    const header = g.el.querySelector<HTMLElement>(".hel-list-group-header")!;
    expect(header.querySelector(".hel-list-group-title")!.textContent).toBe("Today");
    expect(header.querySelector(".hel-list-group-count")!.textContent).toBe("3");
    expect(header.getAttribute("aria-expanded")).toBe("true");
    expect(g.body.classList.contains("hel-list-group-body")).toBe(true);
    expect(g.body.id).toBeTruthy();
    expect(header.getAttribute("aria-controls")).toBe(g.body.id);
    expect(g.body.hidden).toBe(false);
    header.click();
    expect(onToggle).toHaveBeenLastCalledWith(true);
    expect(g.el.classList.contains("is-collapsed")).toBe(true);
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(g.body.hidden).toBe(true);
    key(header, "Enter");
    expect(onToggle).toHaveBeenLastCalledWith(false);
    expect(g.body.hidden).toBe(false);
  });

  it("starts collapsed when asked", () => {
    const g = listGroup(host(), { title: "Older", collapsed: true });
    expect(g.el.classList.contains("is-collapsed")).toBe(true);
    expect(g.el.querySelector(".hel-list-group-chevron")!.classList.contains("is-collapsed")).toBe(true);
    expect(g.body.hidden).toBe(true);
    expect(g.el.querySelector(".hel-list-group-count")).toBeNull();
  });
});

describe("listGroup actions", () => {
  it("draws icon buttons before the count, which never toggle the group", () => {
    const onToggle = vi.fn();
    const onClick = vi.fn();
    const g = listGroup(host(), { title: "Backlog", count: 5, onToggle, actions: [{ icon: "plane", label: "Autopilot", id: "autopilot", pressed: true, onClick }, { icon: "plus", label: "New", onClick: () => {} }] });
    const [plane, plus] = [...g.el.querySelectorAll<HTMLElement>(".hel-list-group-header .hel-list-group-action")];
    expect(plane!.getAttribute("aria-label")).toBe("Autopilot");
    expect(plane!.dataset.action).toBe("autopilot");
    expect(plane!.getAttribute("aria-pressed")).toBe("true");
    expect(plus!.hasAttribute("aria-pressed")).toBe(false);
    expect(plane!.parentElement!.nextElementSibling!.className).toBe("hel-list-group-count");
    plane!.click();
    key(plane!, "Enter");
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
    expect(g.body.hidden).toBe(false);
  });

  it("draws no box without actions", () => {
    expect(listGroup(host(), { title: "Today", actions: [] }).el.querySelector(".hel-list-group-actions")).toBeNull();
  });
});

describe("frame safety (list parts)", () => {
  it("draw into the parent's document", () => {
    const doc = document.implementation.createHTMLDocument("frame");
    const parent = doc.body.appendChild(doc.createElement("div"));
    const g = listGroup(parent, { title: "G", count: 1 });
    listRow(g.body, { title: "A", icon: "x", meta: "m", tag: "t", dot: { tone: "accent", label: "l" }, actions: [{ icon: "play", label: "Play", onClick: () => {} }] });
    for (const el of parent.querySelectorAll("*")) expect(el.ownerDocument).toBe(doc);
  });
});

describe("listRow picture", () => {
  const box = (row: HTMLElement) => row.querySelector<HTMLElement>(".hel-list-row-picture")!;

  it("draws the picture as decoration, in the icon's place", () => {
    const row = listRow(host(), { title: "Ada", icon: "file-text", picture: { url: "ada.png", icon: "user" } });
    expect(row.firstElementChild).toBe(box(row));
    expect(box(row).getAttribute("aria-hidden")).toBe("true");
    expect(box(row).querySelector("img")!.getAttribute("src")).toBe("ada.png");
    expect(box(row).querySelector("img")!.getAttribute("alt")).toBe("");
    expect(row.querySelector(".hel-list-row-icon")).toBeNull();
  });

  it("shows the icon without a picture, and takes one later without a new row", () => {
    const onClick = vi.fn();
    const row = listRow(host(), { title: "Ada", picture: { icon: "user" }, onClick });
    const same = box(row);
    expect(same.dataset.icon).toBe("user");
    expect(same.querySelector("img")).toBeNull();
    row.setPicture("ada.png");
    const img = same.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("ada.png");
    expect(same.classList.contains("has-image")).toBe(true);
    row.setPicture("ada.png");
    expect(same.querySelector("img")).toBe(img);
    row.click();
    expect(onClick).toHaveBeenCalled();
    row.setPicture(undefined);
    expect(same.querySelector("img")).toBeNull();
    expect(same.classList.contains("has-image")).toBe(false);
    expect(box(row)).toBe(same);
  });

  it("falls back to the icon when the picture does not load, but not for a replaced one", () => {
    const row = listRow(host(), { title: "Ada", picture: { url: "old.png", icon: "user" } });
    const old = box(row).querySelector("img")!;
    row.setPicture("new.png");
    old.dispatchEvent(new Event("error"));
    expect(box(row).querySelector("img")!.getAttribute("src")).toBe("new.png");
    box(row).querySelector("img")!.dispatchEvent(new Event("error"));
    expect(box(row).querySelector("img")).toBeNull();
    expect(box(row).dataset.icon).toBe("user");
  });

  it("comes first in a two-line row and keeps a long title whole in the tooltip", () => {
    const title = "A very long name ".repeat(12).trim();
    const row = listRow(host(), { title, sub: "Engineer", chips: ["x"], picture: { icon: "user" } });
    expect(row.classList.contains("has-sub")).toBe(true);
    expect(row.firstElementChild).toBe(box(row));
    expect(row.title).toBe(title);
  });

  it("does nothing on a row without a picture", () => {
    const row = listRow(host(), { title: "Plain" });
    row.setPicture("x.png");
    expect(row.querySelector("img")).toBeNull();
  });
});
