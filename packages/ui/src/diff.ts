import { button } from "./button";
import { make } from "./states";

export type DiffLineKind = "same" | "added" | "removed";

/** One line of text, or how many unchanged lines are left out at this place. */
export type DiffLine = { kind: DiffLineKind; text: string } | { kind: "gap"; count: number };

export interface DiffOptions {
  /** The list's accessible name. Default "Changed lines". */
  label?: string;
  /** How many lines are drawn at first; a button under them draws as many again. Default 200. */
  limit?: number;
}

const SIGN: Record<DiffLineKind, [sign: string, name: string]> = { same: ["", ""], added: ["+", "Added"], removed: ["−", "Removed"] };
const lines = (n: number): string => (n === 1 ? "1 line" : `${n.toLocaleString("en")} lines`);

/**
 * The lines a change added and removed, with the unchanged ones around them. A line carries + or − as well as its
 * colour, wraps to the width there is, and can be selected without its sign. It draws what it is given: finding what
 * changed is the caller's job.
 */
export function diff(parent: HTMLElement, all: readonly DiffLine[], o: DiffOptions = {}): HTMLElement {
  const el = make(parent, "div", ["hel-diff"]);
  const list = make(el, "div", ["hel-diff-lines"]);
  list.setAttribute("role", "list");
  list.setAttribute("aria-label", o.label ?? "Changed lines");
  const limit = Math.max(1, Math.floor(o.limit ?? 200));
  let drawn = 0;

  const draw = (line: DiffLine): HTMLElement => {
    if (line.kind === "gap") {
      const gap = make(list, "div", ["hel-diff-gap"], `${lines(line.count)} not changed`);
      gap.setAttribute("role", "listitem");
      return gap;
    }
    const row = make(list, "div", ["hel-diff-line", `is-${line.kind}`]);
    row.setAttribute("role", "listitem");
    const [sign, name] = SIGN[line.kind];
    const mark = make(row, "span", ["hel-diff-sign"], sign);
    if (name) {
      mark.setAttribute("role", "img");
      mark.setAttribute("aria-label", name);
    }
    make(row, "span", ["hel-diff-text"], line.text);
    return row;
  };

  const more = (focus: boolean): void => {
    const from = drawn;
    drawn = Math.min(all.length, drawn + limit);
    const rows = all.slice(from, drawn).map(draw);
    const left = all.length - drawn;
    if (left > 0) {
      const step = Math.min(limit, left);
      const next = button(el, { text: `Show ${step.toLocaleString("en")} more ${step === 1 ? "line" : "lines"}`, icon: "chevron-down", onClick: () => (next.el.remove(), more(true)) });
      next.el.classList.add("hel-diff-more");
    }
    // The button that had the focus is gone: the first line it brought takes it.
    if (focus && rows[0]) {
      rows[0].tabIndex = -1;
      rows[0].focus({ preventScroll: true });
    }
  };
  more(false);
  return el;
}
