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

  it("brings a group's heading into view with its first row, and the top of the list with the first", () => {
    const box = omnibox(host(), { icon: "terminal", onQuery: () => {}, onChoose: () => {} });
    box.open();
    box.setResults([
      { title: "Recent", rows: rows(["One", "Two"]) },
      { title: "All commands", rows: rows(["Three", "Four"]) },
    ]);
    const body = box.listEl.querySelector<HTMLElement>(".hel-popover-body")!;
    const seen: string[] = [];
    for (const el of body.children as HTMLCollectionOf<HTMLElement>) el.scrollIntoView = () => void seen.push(el.textContent!);
    key(box.input, "ArrowUp");
    expect(seen).toEqual(["Four"]);
    key(box.input, "ArrowUp");
    expect(seen).toEqual(["Four", "Three", "All commands"]);
    key(box.input, "ArrowDown");
    body.scrollTop = 40;
    seen.length = 0;
    key(box.input, "ArrowDown");
    expect(seen).toEqual(["One"]);
    expect(body.scrollTop).toBe(0);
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

  it("draws a second line with its matches marked, and leaves a row without one as it was", () => {
    const box = omnibox(host(), { icon: "file", onQuery: () => {}, onChoose: () => {} });
    box.open({ text: "new compost" });
    box.setResults([{ title: "Notes", rows: [
      { title: "Compost log", meta: "Garden", sub: "A new compost <heap>", subMatches: [[2, 5], [4, 5], [6, 13], [18, 99]] },
      { title: "Plain", meta: "Garden" },
    ] }]);
    const [log, plain] = [...box.listEl.querySelectorAll<HTMLElement>(".hel-list-row")];
    expect(log.classList.contains("has-sub")).toBe(true);
    const sub = log.querySelector(".hel-list-row-sub")!;
    expect(sub.textContent).toBe("A new compost <heap>");
    expect([...sub.querySelectorAll(".suggestion-highlight")].map((m) => m.textContent)).toEqual(["new", "compost", "p>"]);
    expect(log.title).toBe("Compost log\nA new compost <heap>");
    expect(plain.outerHTML).not.toContain("sub");
    expect(plain.title).toBe("Plain");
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

  it("takes the hint and accessible name of its chip, and gets its own back without it", () => {
    const box = omnibox(host(), { icon: "file", label: "Address", onQuery: () => {}, onChoose: () => {} });
    box.open({ scope: { id: "commands", label: "Commands", placeholder: "Find a command" } });
    expect(box.input.placeholder).toBe("Find a command");
    expect(box.input.getAttribute("aria-label")).toBe("Find a command");
    (box.el.querySelector(".hel-chip-remove") as HTMLElement).click();
    expect(box.input.placeholder).toBe("Search or enter address");
    expect(box.input.getAttribute("aria-label")).toBe("Address");
  });

  const commands = { id: "commands", label: "Commands" };
  const noResults = (q: string) => ({ message: `No command matches “${q}”`, action: `Search everything for “${q}”` });
  const line = (el: HTMLElement) => el.querySelector(".hel-omnibox-group")?.textContent;

  it("says so when a scoped search finds nothing, and Enter searches everything for the same text", () => {
    const onChoose = vi.fn();
    const asked: [string, string | null][] = [];
    const box = omnibox(host(), {
      icon: "file",
      noResults,
      onChoose,
      onQuery: (q, scope) => {
        asked.push([q, scope?.id ?? null]);
        box.setResults(scope ? [] : [{ rows: rows(["Search notes for “zzz”"]) }]);
      },
    });
    box.open({ scope: commands, text: "zzz" });
    expect(line(box.listEl)).toBe("No command matches “zzz”");
    expect(box.listEl.querySelector(".is-active")!.textContent).toBe("Search everything for “zzz”");
    key(box.input, "Enter");
    expect(box.isOpen()).toBe(true);
    expect(box.scope()).toBe(null);
    expect(box.input.value).toBe("zzz");
    expect(asked.at(-1)).toEqual(["zzz", null]);
    expect(line(box.listEl)).toBeUndefined();
    expect(onChoose).not.toHaveBeenCalled();
  });

  it("drops the no-match line with the chip while the wider search is still running, and a click does the same", () => {
    const box = omnibox(host(), { icon: "file", noResults, onQuery: () => {}, onChoose: () => {} });
    box.open({ scope: commands, text: "zzz" });
    box.setResults([]);
    (box.listEl.querySelector(".hel-list-row") as HTMLElement).click();
    expect(box.scope()).toBe(null);
    expect(box.input.value).toBe("zzz");
    expect(box.listEl.hidden).toBe(true);
  });

  it("shows no no-match line unscoped, with an empty box, with rows or when noResults answers null", () => {
    const box = omnibox(host(), { icon: "file", noResults: (q, s) => (s.id === "notes" ? null : noResults(q)), onQuery: () => {}, onChoose: () => {} });
    for (const o of [{ text: "zzz" }, { scope: commands, text: "  " }, { scope: { id: "notes", label: "Notes" }, text: "zzz" }]) {
      box.open({ scope: null, ...o });
      box.setResults([]);
      expect(box.listEl.hidden).toBe(true);
    }
    box.open({ scope: commands, text: "zzz" });
    box.setResults([{ title: "Commands", rows: rows(["Zzz"]) }]);
    expect(line(box.listEl)).toBe("Commands");
    expect(box.listEl.querySelectorAll(".hel-list-row")).toHaveLength(1);
  });

  it("has its styles in the design system", () => {
    const css = designSystemCss();
    for (const cls of [".hel-omnibox", ".hel-omnibox.is-open", ".hel-omnibox-icon", ".hel-omnibox-input", ".hel-omnibox-list", ".hel-omnibox-group", ".hel-omnibox-star.is-active"]) {
      expect(css).toContain(cls);
    }
  });

  it("gives a row's action a button and Shift+Delete, keeps the box open and asks again", async () => {
    const run = vi.fn();
    const onChoose = vi.fn();
    let asked = 0;
    const box = omnibox(host(), { icon: "file", onQuery: () => { asked++; }, onChoose });
    const set = (title: string): OmniboxRow => ({ title, action: { icon: "trash-2", label: "Delete this set", run: () => run(title) } });
    const draw = (titles: string[]) => box.setResults([{ title: "Tab sets", rows: titles.map(set) }, { rows: rows(["Plain"]) }]);
    const shift = () => box.input.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", shiftKey: true, bubbles: true }));
    box.open();
    draw(["a", "b", "c"]);
    const buttons = box.listEl.querySelectorAll<HTMLButtonElement>(".hel-omnibox-row-action");
    expect(buttons).toHaveLength(3);
    expect(buttons[0].getAttribute("aria-label")).toBe("Delete this set");
    buttons[1].click();
    await vi.waitFor(() => expect(asked).toBe(2));
    expect(run).toHaveBeenLastCalledWith("b");
    expect(onChoose).not.toHaveBeenCalled();
    expect(box.isOpen()).toBe(true);
    // The row that moved into its place is active.
    draw(["a", "c"]);
    expect(box.listEl.querySelector(".is-active")!.textContent).toBe("c");
    shift();
    await vi.waitFor(() => expect(asked).toBe(3));
    expect(run).toHaveBeenLastCalledWith("c");
    // A row without an action leaves the key to the text box.
    draw(["a"]);
    key(box.input, "ArrowDown");
    expect(shift()).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
