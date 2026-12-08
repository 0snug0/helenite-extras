import { badge, make, type Tone } from "./states";

export interface KeyValueRow {
  key: string;
  /** Text, a list of items, or a node drawn as given. */
  value: string | string[] | Node;
  /** Shown (with `is-empty`) when the value is "" or []. Default "None". */
  empty?: string;
  /** Marks a list item as new (`is-new`, and a "new" badge), as in a permission review. */
  isNew?: (item: string) => boolean;
  /** The new items' tone: `accent` (the default) or `warning`, for something to look at twice (a permission being added). */
  newTone?: "accent" | "warning";
  /**
   * Flags a list item with a badge of its own, for a state other than "new" (a provider that is "not installed"). The
   * item takes the tone as a class (`is-warning`). Checked before `isNew`; a flagged item is not also marked new.
   */
  flag?: (item: string) => { text: string; tone: Tone } | undefined;
}

/** A definition list: a key and its value per row. */
export function keyValue(parent: HTMLElement, rows: KeyValueRow[]): HTMLElement {
  const el = make(parent, "dl", ["hel-kv"]);
  for (const r of rows) {
    const row = make(el, "div", ["hel-kv-row"]);
    make(row, "dt", ["hel-kv-key"], r.key);
    const value = make(row, "dd", ["hel-kv-value"]);
    const v = r.value;
    if (typeof v === "string" ? v === "" : Array.isArray(v) && v.length === 0) {
      value.classList.add("is-empty");
      value.textContent = r.empty ?? "None";
    } else if (typeof v === "string") {
      value.textContent = v;
    } else if (Array.isArray(v)) {
      const list = make(value, "ul", []);
      for (const item of v) {
        const li = make(list, "li", [], item);
        const f = r.flag?.(item);
        if (f) {
          if (f.tone !== "default") li.classList.add(`is-${f.tone}`);
          li.append(" ");
          badge(li, f.text, f.tone);
        } else if (r.isNew?.(item)) {
          const tone = r.newTone ?? "accent";
          li.classList.add("is-new");
          if (tone === "warning") li.classList.add("is-warning");
          li.append(" ");
          badge(li, "new", tone);
        }
      }
    } else {
      value.appendChild(v);
    }
  }
  return el;
}
