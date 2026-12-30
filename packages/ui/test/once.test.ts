import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dropdown, once, setMenuRenderer } from "../src";
import type { MenuItemSpec } from "../src";

type Item = Exclude<MenuItemSpec, "separator">;
let seen: MenuItemSpec[] = [];
const platform = (p: string) => vi.spyOn(navigator, "platform", "get").mockReturnValue(p);
const click = (o: MouseEventInit = {}) => new MouseEvent("click", o);
const open = (el: HTMLElement): Item[] => {
  el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
  return seen as Item[];
};
const make = (more: object = {}) => {
  const onChange = vi.fn();
  const d = dropdown(document.body, { label: "Model", options: [{ value: "a", text: "A" }, { value: "b", text: "B" }], value: "a", onChange, ...more });
  return { d, onChange };
};

beforeEach(() => { platform("MacIntel"); setMenuRenderer((items) => { seen = items; }); });
afterEach(() => { setMenuRenderer(null); vi.restoreAllMocks(); document.body.innerHTML = ""; });

describe("a pick for this time only", () => {
  it("a dropdown without the option has no line, and Cmd does nothing special", () => {
    const { d, onChange } = make();
    const items = open(d.el);
    expect(items.map((i) => i.title)).toEqual(["A", "B"]);
    items[1].onClick(click({ metaKey: true }));
    expect(onChange.mock.calls).toEqual([["b"]]);
  });

  it("the menu ends with how, and onChange says whether Cmd was held", () => {
    const { d, onChange } = make({ once: true });
    const items = open(d.el);
    expect(items[2]).toBe("separator");
    expect(items[3]).toMatchObject({ title: "⌘ click: this time only", disabled: true });
    items[1].onClick(click({ metaKey: true }));
    items[0].onClick(click());
    items[1].onClick(new KeyboardEvent("keydown", { key: "Enter", metaKey: true }));
    expect(onChange.mock.calls).toEqual([["b", true], ["a", false], ["b", true]]);
    // A change made without the menu (a typed letter) is a plain one.
    d.el.value = "a";
    d.el.dispatchEvent(new Event("change"));
    expect(onChange).toHaveBeenLastCalledWith("a", false);
  });

  it("the choice it has already is only picked again to keep one that was for once", () => {
    const { d, onChange } = make({ once: true });
    open(d.el)[0].onClick(click());
    expect(onChange).not.toHaveBeenCalled();
    once.mark(d.el, "Model", true);
    open(d.el)[0].onClick(click({ metaKey: true }));
    expect(onChange).not.toHaveBeenCalled();
    open(d.el)[0].onClick(click());
    expect(onChange.mock.calls).toEqual([["a", false]]);
  });

  it("is Ctrl elsewhere", () => {
    platform("Win32");
    const { d, onChange } = make({ once: true });
    const items = open(d.el);
    expect(items[3].title).toBe("Ctrl click: this time only");
    items[1].onClick(click({ ctrlKey: true }));
    items[0].onClick(click({ metaKey: true }));
    expect(onChange.mock.calls).toEqual([["b", true], ["a", false]]);
    expect(once.isOnce()).toBe(false);
  });

  it("marks the picker in its name and tooltip, and takes it back", () => {
    const { d } = make();
    d.el.title = "Model";
    once.mark(d.el, "Model", true);
    expect([d.el.classList.contains("is-once"), d.el.getAttribute("aria-label"), d.el.title]).toEqual([true, "Model: this time only", "Model: this time only"]);
    once.mark(d.el, "Model", true);
    expect(d.el.title).toBe("Model: this time only");
    d.el.title = "No levels.";
    once.mark(d.el, "Model", true);
    expect(d.el.title).toBe("No levels.\nModel: this time only");
    once.mark(d.el, "Model", false);
    expect([d.el.classList.contains("is-once"), d.el.getAttribute("aria-label"), d.el.title]).toEqual([false, "Model", "No levels."]);
    const b = document.body.appendChild(document.createElement("button"));
    once.mark(b, "Harness: Codex", true);
    expect([b.getAttribute("aria-label"), b.hasAttribute("title")]).toEqual(["Harness: Codex, this time only", false]);
  });
});
