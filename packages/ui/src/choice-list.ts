import { renderIcon } from "./icons";
import { linkCard, type LinkCardOptions } from "./link-card";
import { badge, make, type Tone } from "./states";

/** A detail longer than this is clamped to one line with a chevron to expand it. */
const LONG_DETAIL = 60;

function setOpen(row: HTMLElement, open: boolean): void {
  row.classList.toggle("is-open", open);
  row.querySelector(".hel-choice-detail")?.classList.toggle("is-clamped", !open);
  row.setAttribute("aria-expanded", String(open));
}

export interface ChoiceOption<T> {
  value: T;
  text: string;
  /** A second line under the text. */
  detail?: string;
  icon?: string;
  /** A short label after the text ("Recommended"). */
  tag?: string;
  disabled?: boolean;
  /** A key that picks this option while the list has focus; shown as a hint. */
  key?: string;
  /**
   * Draws more about the option under its detail (a rendered preview of what it would make), in a
   * `hel-choice-preview` block inside the row. It is read as part of the option, so draw nothing to act on into it.
   */
  preview?: (el: HTMLElement) => void;
  /** A badge at the end of the row ("Found"). */
  badge?: { text: string; tone?: Tone };
  /**
   * Draws something the user can act on beside the option (a "How to install" link), in a `hel-choice-extra` slot that
   * is the row's sibling, not inside the option, so it is reached by Tab and not read as part of the option.
   */
  trailing?: (el: HTMLElement) => void;
  /** What a hover on the option's text adds, such as an explanation that is not worth a line. */
  tooltip?: string;
  /**
   * Things the option is about (a ticket), one line each that opens it. One option with a line draws the whole list as
   * cards: the indicator outside each card, the lines inside it, beside the option so a press on one never picks.
   */
  lines?: Omit<LinkCardOptions, "wrap">[];
}

interface ChoiceListBase<T> {
  options: ChoiceOption<T>[];
  /** The list's accessible name. */
  label?: string;
  /**
   * A mark before each row showing whether it is picked: `radio` (a radio dot, for a single list), `check` (a
   * checkbox, for a multi list) or `none` (the default, for a list where a pick acts at once, as in `ui.choose`).
   */
  indicator?: "radio" | "check" | "none";
}

/** Pick one: `onChange` gets the value. */
export interface ChoiceListSingleOptions<T> extends ChoiceListBase<T> { multi?: false; value?: T; onChange: (v: T) => void }
/** Pick any number: `onChange` gets the selected values in option order. */
export interface ChoiceListMultiOptions<T> extends ChoiceListBase<T> { multi: true; value?: T[]; onChange: (v: T[]) => void }
export type ChoiceListOptions<T> = ChoiceListSingleOptions<T> | ChoiceListMultiOptions<T>;

export interface ChoiceListHandle<T> {
  el: HTMLElement;
  /** Selects these values (one, or an array for a multi list), without calling `onChange`. */
  setValue(v: T | T[] | undefined): void;
}

/** Option rows to pick from inline, with an optional detail, icon, tag and key hint. Arrow keys move; Enter or Space picks. */
export function choiceList<T>(parent: HTMLElement, o: ChoiceListSingleOptions<T>): ChoiceListHandle<T>;
export function choiceList<T>(parent: HTMLElement, o: ChoiceListMultiOptions<T>): ChoiceListHandle<T>;
export function choiceList<T>(parent: HTMLElement, o: ChoiceListOptions<T>): ChoiceListHandle<T> {
  const el = make(parent, "div", ["hel-choice-list"]);
  el.setAttribute("role", "listbox");
  if (o.label) el.setAttribute("aria-label", o.label);
  else if (parent.classList.contains("hel-field-control") && parent.dataset.labelledby) el.setAttribute("aria-labelledby", parent.dataset.labelledby);
  if (o.multi) {
    el.classList.add("is-multi");
    el.setAttribute("aria-multiselectable", "true");
  }
  // A multi list's value is an array of values; a single list's value is one value, even when T is itself an array.
  const toSet = (v: T | T[] | undefined): Set<T> => new Set(v === undefined ? [] : o.multi ? (v as T[]) : [v as T]);
  let selected = toSet(o.value);
  const rows: [ChoiceOption<T>, HTMLElement][] = [];
  const paint = (): void => {
    for (const [opt, row] of rows) {
      const on = selected.has(opt.value);
      row.classList.toggle("is-selected", on);
      row.setAttribute("aria-selected", String(on));
    }
  };
  const pick = (opt: ChoiceOption<T>): void => {
    if (opt.disabled) return;
    if (o.multi) {
      if (selected.has(opt.value)) selected.delete(opt.value);
      else selected.add(opt.value);
      paint();
      o.onChange(o.options.map((x) => x.value).filter((v) => selected.has(v)));
    } else {
      selected = new Set([opt.value]);
      paint();
      o.onChange(opt.value);
    }
  };

  const indicator = o.indicator ?? "none";
  const cards = o.options.some((x) => x.lines?.length);
  for (const opt of o.options) {
    // An option with something beside it sits with that in a plain wrapper; the option itself holds nothing to act on.
    const card = cards ? make(el, "div", ["hel-choice-pick"]) : null;
    if (card && indicator !== "none") make(card, "span", ["hel-choice-indicator", `is-${indicator}`]).setAttribute("aria-hidden", "true");
    const holder = card ? make(card, "div", ["hel-choice-box"]) : opt.trailing ? make(el, "div", ["hel-choice-item"]) : el;
    const row = make(holder, "div", ["hel-choice"]);
    row.setAttribute("role", "option");
    row.dataset.value = String(opt.value);
    row.tabIndex = opt.disabled ? -1 : 0;
    if (!card && indicator !== "none") make(row, "span", ["hel-choice-indicator", `is-${indicator}`]).setAttribute("aria-hidden", "true");
    if (opt.icon) renderIcon(make(row, "span", ["hel-choice-icon"]), opt.icon);
    const body = make(row, "div", ["hel-choice-body"]);
    const title = make(body, "div", ["hel-choice-title"]);
    const text = make(title, "span", ["hel-choice-text"], opt.text);
    if (opt.tooltip) {
      text.title = opt.tooltip;
      row.setAttribute("aria-description", opt.tooltip);
    }
    if (opt.tag) badge(title, opt.tag, "accent").classList.add("hel-choice-tag");
    if (opt.detail) {
      const detail = make(body, "div", ["hel-choice-detail"], opt.detail);
      // A long detail shows one line, with a chevron to open the rest; the chevron never picks the option.
      if (opt.detail.length > LONG_DETAIL || opt.detail.includes("\n")) {
        detail.classList.add("is-clamped");
        row.classList.add("is-expandable");
        const more = make(row, "span", ["hel-choice-more"]);
        more.setAttribute("aria-hidden", "true");
        renderIcon(more, "chevron-down");
        more.addEventListener("click", (e) => {
          e.stopPropagation();
          setOpen(row, !row.classList.contains("is-open"));
        });
      }
    }
    if (opt.preview) opt.preview(make(body, "div", ["hel-choice-preview"]));
    if (opt.badge) badge(row, opt.badge.text, opt.badge.tone).classList.add("hel-choice-badge");
    if (opt.key) make(row, "kbd", ["hel-choice-key"], opt.key);
    if (opt.lines?.length) {
      const lines = make(holder, "div", ["hel-choice-lines"]);
      for (const line of opt.lines) linkCard(lines, line);
    }
    if (opt.trailing) opt.trailing(make(holder, "div", ["hel-choice-extra"]));
    if (opt.disabled) {
      row.classList.add("is-disabled");
      row.setAttribute("aria-disabled", "true");
    }
    // A card is pressed anywhere, its indicator included, but not on something in it that acts by itself.
    if (card) card.addEventListener("click", (e) => { if (!(e.target as Element).closest("button, a, input")) pick(opt); });
    else row.addEventListener("click", () => pick(opt));
    rows.push([opt, row]);
  }
  el.addEventListener("keydown", (e) => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const current = rows.find(([, r]) => r === e.target);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!current) return;
      e.preventDefault();
      const enabled = rows.filter(([x]) => !x.disabled).map(([, r]) => r);
      enabled[enabled.indexOf(current[1]) + (e.key === "ArrowDown" ? 1 : -1)]?.focus({ preventScroll: true });
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && current) {
      e.preventDefault();
      pick(current[0]);
      return;
    }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && current?.[1].classList.contains("is-expandable")) {
      e.preventDefault();
      setOpen(current[1], e.key === "ArrowRight");
      return;
    }
    const keyed = rows.find(([x]) => x.key !== undefined && x.key.toLowerCase() === e.key.toLowerCase());
    if (keyed && !keyed[0].disabled) {
      e.preventDefault();
      keyed[1].focus({ preventScroll: true });
      pick(keyed[0]);
    }
  });
  paint();
  return {
    el,
    setValue(v) {
      selected = toSet(v);
      paint();
    },
  };
}
