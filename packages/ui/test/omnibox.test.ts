import { afterEach, describe, expect, it, vi } from "vitest";
import { designSystemCss } from "./ds-css";
import { omnibox, type OmniboxRow } from "../src";

const host = () => document.body.appendChild(document.createElement("div"));
const key = (el: HTMLElement, k: string) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));

afterEach(() => {
  document.body.innerHTML = "";
});

const rows = (titles: string[]): OmniboxRow[] => titles.map((title) => ({ title, icon: "file-text" }));

describe("omnibox", () => {
  it("rests as an icon and a location, opens as a box with the search icon", () => {
    const onQuery = vi.fn();
    const box = omnibox(host(), { icon: "file-text", onQuery, onChoose: () => {} });
    box.locationEl.textContent = "Roadmap";
    expect(box.input.hidden).toBe(true);
    expect(box.locationEl.hidden).toBe(false);
    box.el.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
    expect(box.isOpen()).toBe(true);
    expect(box.el.classList.contains("is-open")).toBe(true);
    expect(box.locationEl.hidden).toBe(true);
    expect(box.input.hidden).toBe(false);
    expect(box.input.placeholder).toBe("Search or enter address");
    expect(onQuery).toHaveBeenCalledWith("", null);
  });

  it("draws groups, moves through them as one list and picks with Enter", () => {
    const onChoose = vi.fn();
    const box = omnibox(host(), { icon: "globe", onQuery: () => {}, onChoose });
    box.open({ text: "road" });
    box.setResults([
      { title: "Open tabs", rows: rows(["Roadmap"]) },
      { title: "Notes", rows: rows(["Roadmap 2027", "Road trip"]) },
      { rows: [{ title: "Search notes for “road”", icon: "search" }] },
      { title: "Empty", rows: [] },
    ]);
    expect([...box.listEl.querySelectorAll(".hel-omnibox-group")].map((g) => g.textContent)).toEqual(["Open tabs", "Notes"]);
    expect(box.listEl.hidden).toBe(false);
    expect(box.listEl.querySelector(".hel-list-row.is-active")!.textContent).toBe("Roadmap");
    key(box.input, "ArrowDown");
    key(box.input, "ArrowDown");
    expect(box.listEl.querySelector(".is-active")!.textContent).toBe("Road trip");
    key(box.input, "ArrowUp");
    key(box.input, "ArrowUp");
    key(box.input, "ArrowUp");
    expect(box.listEl.querySelector(".is-active")!.textContent).toContain("Search notes");
    key(box.input, "Enter");
    expect(onChoose.mock.calls[0][0].title).toBe("Search notes for “road”");
    expect(box.isOpen()).toBe(false);
  });

  it("draws a hotkey as a kbd and hides an empty list", () => {
    const box = omnibox(host(), { icon: "terminal", onQuery: () => {}, onChoose: () => {} });
    box.open();
    box.setResults([{ title: "Commands", rows: [{ title: "Split right", hotkey: "⌘ \\" }] }]);
    expect(box.listEl.querySelector("kbd.suggestion-hotkey")!.textContent).toBe("⌘ \\");
    box.setResults([]);
    expect(box.listEl.hidden).toBe(true);
    expect(box.input.getAttribute("aria-expanded")).toBe("false");
  });

  it("Escape closes and shows the location again", () => {
    const box = omnibox(host(), { icon: "file", onQuery: () => {}, onChoose: () => {} });
    box.open({ text: "x" });
    key(box.input, "Escape");
    expect(box.isOpen()).toBe(false);
    expect(box.input.value).toBe("");
    expect(box.locationEl.hidden).toBe(false);
  });

  it("a typed prefix gives a scope chip, and Backspace in the empty box removes it", () => {
    const onQuery = vi.fn();
    const commands = { id: "commands", label: "Commands" };
    const box = omnibox(host(), { icon: "file", prefixScopes: { ">": commands }, onQuery, onChoose: () => {} });
    box.open();
    box.input.value = ">split";
    box.input.dispatchEvent(new Event("input"));
    expect(box.scope()).toEqual(commands);
    expect(box.input.value).toBe("split");
    expect(box.el.querySelector(".hel-chip")!.textContent).toContain("Commands");
    expect(onQuery).toHaveBeenLastCalledWith("split", commands);
    box.input.value = "";
    key(box.input, "Backspace");
    expect(box.scope()).toBe(null);
    expect(box.el.querySelector(".hel-chip")).toBe(null);
    expect(onQuery).toHaveBeenLastCalledWith("", null);
  });

  it("open() shows the text box and puts the cursor in it, so a new tab can type at once", () => {
    const box = omnibox(host(), { icon: "globe", onQuery: () => {}, onChoose: () => {} });
    box.open();
    expect(box.input.hidden).toBe(false);
    expect(document.activeElement).toBe(box.input);
  });

  it("opens scoped", () => {
    const box = omnibox(host(), { icon: "file", onQuery: () => {}, onChoose: () => {} });
    box.open({ scope: { id: "notes", label: "Notes" } });
    expect(box.scope()!.id).toBe("notes");
    expect(box.el.querySelector(".hel-chip-remove")!.getAttribute("aria-label")).toBe("Remove Notes");
  });

  it("has its styles in the design system", () => {
    const css = designSystemCss();
    for (const cls of [".hel-omnibox", ".hel-omnibox.is-open", ".hel-omnibox-icon", ".hel-omnibox-input", ".hel-omnibox-list", ".hel-omnibox-group", ".hel-omnibox-star.is-active"]) {
      expect(css).toContain(cls);
    }
  });
});
