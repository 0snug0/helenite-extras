import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectFilter, setMenuRenderer, type MenuItemSpec, type MenuOpenOptions } from "../src";

type Item = Exclude<MenuItemSpec, "separator">;
let opened: { items: Item[]; o?: MenuOpenOptions }[];
const icons = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>("[data-icon]")].map((i) => i.dataset.icon);

beforeEach(() => {
  document.body.replaceChildren();
  opened = [];
  setMenuRenderer((items, _at, o) => void opened.push({ items: items as Item[], o }));
});
afterEach(() => setMenuRenderer(null));

describe("projectFilter", () => {
  it("shows a folder and the project's name, whole in the tooltip, and a chevron", () => {
    const name = "Allotment and garden planning 2027";
    const el = projectFilter(document.body, { project: name, value: "this", onChange: () => {} });
    expect(el.tagName).toBe("BUTTON");
    expect(el.textContent).toBe(name);
    expect(el.title).toBe(name);
    expect(el.getAttribute("aria-haspopup")).toBe("menu");
    expect(icons(el)).toEqual(["folder", "chevron-down"]);
  });

  it("shows folders and All projects", () => {
    const el = projectFilter(document.body, { project: "Garden", value: "all", onChange: () => {} });
    expect(el.textContent).toBe("All projects");
    expect(el.title).toBe("All projects");
    expect(icons(el)).toEqual(["folders", "chevron-down"]);
  });

  it("opens a menu with the two choices, the current one checked, in its own document", () => {
    projectFilter(document.body, { project: "Garden", value: "this", onChange: () => {} }).click();
    expect(opened[0].items.map((i) => [i.title, i.icon, i.checked])).toEqual([["All projects", "folders", false], ["Garden", "folder", true]]);
    expect(opened[0].o?.doc).toBe(document);
  });

  it("reports the other choice, not the current one, and keeps no state", () => {
    const onChange = vi.fn();
    const el = projectFilter(document.body, { project: "Garden", value: "this", onChange });
    el.click();
    opened[0].items[1].onClick();
    expect(onChange).not.toHaveBeenCalled();
    opened[0].items[0].onClick();
    expect(onChange.mock.calls).toEqual([["all"]]);
    expect(el.textContent).toBe("Garden");
  });

  it("opens with the arrow keys, but not on a key the open menu handled", () => {
    const el = projectFilter(document.body, { project: "Garden", value: "this", onChange: () => {} });
    const press = (key: string, handled = false) => {
      const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      if (handled) e.preventDefault();
      el.dispatchEvent(e);
      return e;
    };
    expect(press("ArrowDown").defaultPrevented).toBe(true);
    press("ArrowUp");
    expect(opened).toHaveLength(2);
    press("ArrowDown", true);
    press("a");
    expect(opened).toHaveLength(2);
  });

  it("read-only is a plain All projects label, not a button", () => {
    const el = projectFilter(document.body, { readOnly: true });
    expect(el.tagName).toBe("SPAN");
    expect(el.classList.contains("hel-status-text")).toBe(true);
    expect(el.textContent).toBe("All projects");
    expect(el.title).toBe("This page covers all projects");
    expect(icons(el)).toEqual(["folders"]);
    el.click();
    expect(opened).toHaveLength(0);
  });
});
