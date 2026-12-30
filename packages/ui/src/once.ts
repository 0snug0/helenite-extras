import type { MenuItemSpec } from "./menu";

// A pick for this time only: the choice made with Cmd held (Ctrl on Windows and Linux) counts for the one ticket or
// session at hand, and what the next one starts with stays as it was.

const mac = (): boolean => typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
const WORDS = "this time only";
/** The tooltip an element had before it was marked, and the one the mark gave it. */
const TIPS = new WeakMap<HTMLElement, { base: string; marked: string }>();

/** The menu's last line, which says how. Put it after the choices of a menu whose `onClick` asks `isOnce`. */
function hint(): MenuItemSpec[] {
  return ["separator", { title: `${mac() ? "⌘" : "Ctrl"} click: ${WORDS}`, heading: true, disabled: true, onClick: () => {} }];
}

/** Whether the click or key that picked a menu item (what its `onClick` gets) means this time only. */
function isOnce(e?: MouseEvent | KeyboardEvent): boolean {
  return !!e && (mac() ? e.metaKey : e.ctrlKey);
}

/**
 * Rings a picker whose choice is for this time only, and says so in its name and tooltip; `on: false` takes it back.
 * `label`: the picker's name. Call it again after you set the picker's `title`.
 */
function mark(el: HTMLElement, label: string, on: boolean): void {
  const name = `${label}${label.includes(":") ? "," : ":"} ${WORDS}`;
  el.classList.toggle("is-once", on);
  el.setAttribute("aria-label", on ? name : label);
  const was = TIPS.get(el);
  const base = was && el.title === was.marked ? was.base : el.title;
  TIPS.delete(el);
  if (!on || !base) {
    el.title = base;
    if (!base) el.removeAttribute("title");
    return;
  }
  // A tooltip that says more than the name (why it cannot be changed) keeps saying it.
  const marked = base === label ? name : `${base}\n${name}`;
  TIPS.set(el, { base, marked });
  el.title = marked;
}

export const once = { hint, isOnce, mark };
