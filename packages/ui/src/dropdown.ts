import { joinField } from "./field";
import { openMenu, type MenuItemSpec } from "./menu";

export interface DropdownOptions<T extends string> {
  /** The choices; they come first, so they may be empty or hold ungrouped ones (such as "All"). */
  options: { value: T; text: string }[];
  /** Choices under headings, after `options`: native `<optgroup label>`s, and a heading in the menu. A group with no options is skipped. */
  groups?: { label: string; options: { value: T; text: string }[] }[];
  value?: T;
  /** The accessible name, when there is no visible label (a field's label names it otherwise). */
  label?: string;
  /** A shorter dropdown for toolbars and table rows. */
  compact?: boolean;
  onChange?: (v: T) => void;
}

export interface DropdownHandle<T extends string> {
  el: HTMLSelectElement;
  setValue(v: T): void;
  setDisabled(d: boolean): void;
}

// Keys that open a closed select's list: the menu takes their place so the native one never shows.
const OPEN_KEYS = new Set([" ", "Enter", "ArrowDown", "ArrowUp", "F4"]);
const BOUND = new WeakSet<HTMLSelectElement>();

/**
 * Opens `select`'s choices in the design-system menu (a check on the picked one, the whole list at once) instead of the
 * native list, under the select. The select stays the control's state: picking sets its value and fires `change`.
 * Every dropdown goes through this, so they all open the same menu. Calling it twice on one select is harmless.
 */
export function selectMenu(select: HTMLSelectElement): void {
  if (BOUND.has(select)) return;
  BOUND.add(select);
  const open = (e: Event) => {
    if (select.disabled) return;
    e.preventDefault();
    select.focus({ preventScroll: true });
    const r = select.getBoundingClientRect();
    const item = (o: HTMLOptionElement): MenuItemSpec => ({
      title: o.textContent ?? o.value,
      checked: o.value === select.value,
      disabled: o.disabled || o.parentElement?.matches("optgroup:disabled") === true,
      onClick: () => {
        if (o.value === select.value) return;
        select.value = o.value;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      },
    });
    const items: MenuItemSpec[] = [];
    for (const child of Array.from(select.children)) {
      if (child instanceof HTMLOptGroupElement) {
        const opts = Array.from(child.querySelectorAll("option"));
        if (!opts.length) continue;
        items.push({ title: child.label, heading: true, disabled: true, onClick: () => {} }, ...opts.map(item));
      } else if (child instanceof HTMLOptionElement) items.push(item(child));
    }
    openMenu(
      items,
      { x: r.left, y: r.bottom },
      { doc: select.ownerDocument, width: r.width },
    );
  };
  select.addEventListener("mousedown", (e) => {
    if (e.button === 0) open(e);
  });
  select.addEventListener("keydown", (e) => {
    // While the menu is open its keys (arrows, Enter) are handled, and marked so, before they reach the select.
    if (e.defaultPrevented) return;
    if (OPEN_KEYS.has(e.key) && !e.metaKey && !e.ctrlKey) open(e);
  });
}

/** A `<select>` with Obsidian's `dropdown` class, so a theme's dropdown look applies. Its list opens in the menu. */
export function dropdown<T extends string>(parent: HTMLElement, o: DropdownOptions<T>): DropdownHandle<T> {
  const doc = parent.ownerDocument;
  const el = doc.createElement("select");
  el.classList.add("hel-select", "dropdown");
  if (o.compact) el.classList.add("is-compact");
  if (o.label) el.setAttribute("aria-label", o.label);
  const add = (into: HTMLElement, opt: { value: T; text: string }) => {
    const option = doc.createElement("option");
    option.value = opt.value;
    option.textContent = opt.text;
    into.appendChild(option);
  };
  for (const opt of o.options) add(el, opt);
  for (const g of o.groups ?? []) {
    if (!g.options.length) continue;
    const group = doc.createElement("optgroup");
    group.label = g.label;
    for (const opt of g.options) add(group, opt);
    el.appendChild(group);
  }
  if (o.value !== undefined) el.value = o.value;
  el.addEventListener("change", () => o.onChange?.(el.value as T));
  selectMenu(el);
  joinField(parent, el);
  parent.appendChild(el);
  return {
    el,
    setValue(v) {
      el.value = v;
    },
    setDisabled(d) {
      el.disabled = d;
    },
  };
}
