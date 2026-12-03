import { button } from "./button";
import { renderIcon } from "./icons";
import { make } from "./states";

/** One entry: `level` 1 is a top heading, 2 sits under it, and so on (default 1). */
export interface TocItem {
  id: string;
  text: string;
  level?: number;
}

/**
 * `panel`: a "Contents" list beside the page, with a head that folds it. `ticks`: a thin column of ticks for a narrow
 * page; hovering it, or moving focus into it, shows the full list over the page.
 */
export type TocVariant = "panel" | "ticks";

export interface TocOptions {
  items: TocItem[];
  /** The entry the reader is at: marked, and kept in view in a list that scrolls. */
  active?: string | null;
  variant?: TocVariant;
  /** The head's text and the list's accessible name. Default "Contents". */
  title?: string;
  /** A panel starts folded under its head. Default false. */
  collapsed?: boolean;
  /** What the list says when `items` is empty. Default "No entries". */
  empty?: string;
  onSelect?: (id: string) => void;
  /**
   * Called when the head is clicked with the state asked for. With it, nothing changes until you call `setCollapsed`;
   * without it, the head folds and unfolds the panel itself.
   */
  onCollapse?: (collapsed: boolean) => void;
  /** Puts a "Hide contents" button in a panel's head, for a page that can do without it (draw `ticks` in its place). */
  onHide?: () => void;
  /** Puts a "Show contents" button in the head of the ticks' list, to bring the panel back. */
  onShow?: () => void;
}

export interface TocHandle {
  el: HTMLElement;
  setItems(items: TocItem[]): void;
  setActive(id: string | null): void;
  setVariant(variant: TocVariant): void;
  setCollapsed(collapsed: boolean): void;
}

let lists = 0;

const level = (item: TocItem): number => Math.max(1, Math.min(6, Math.floor(item.level ?? 1)));

/** A table of contents: a foldable panel beside the page, or a column of ticks that shows the list on hover. */
export function toc(parent: HTMLElement, o: TocOptions): TocHandle {
  const title = o.title ?? "Contents";
  const el = make(parent, "nav", ["hel-toc"]);
  el.setAttribute("aria-label", title);
  const ticks = make(el, "div", ["hel-toc-ticks"]);
  ticks.setAttribute("aria-hidden", "true");
  const panel = make(el, "div", ["hel-toc-panel"]);
  const head = make(panel, "div", ["hel-toc-head"]);
  const list = make(panel, "ol", ["hel-toc-list"]);
  list.id = `hel-toc-${++lists}`;

  let items = o.items;
  let active = o.active ?? null;
  let variant: TocVariant = o.variant ?? "panel";
  let collapsed = o.collapsed ?? false;

  const drawHead = (): void => {
    head.replaceChildren();
    if (variant === "panel") {
      const toggle = make(head, "button", ["hel-toc-toggle"]);
      toggle.setAttribute("type", "button");
      toggle.setAttribute("aria-controls", list.id);
      toggle.setAttribute("aria-expanded", String(!collapsed));
      renderIcon(make(toggle, "span", ["hel-toc-chevron"]), "chevron-down");
      make(toggle, "span", ["hel-toc-title"], title);
      toggle.addEventListener("click", () => {
        if (o.onCollapse) o.onCollapse(!collapsed);
        else setCollapsed(!collapsed);
      });
      if (o.onHide) button(head, { variant: "icon", icon: "panel-left-close", label: `Hide ${title.toLowerCase()}`, onClick: () => o.onHide?.() });
    } else {
      make(head, "span", ["hel-toc-title"], title);
      if (o.onShow) button(head, { variant: "icon", icon: "panel-left-open", label: `Show ${title.toLowerCase()}`, onClick: () => o.onShow?.() });
    }
  };

  const drawItems = (): void => {
    list.replaceChildren();
    ticks.replaceChildren();
    if (!items.length) make(list, "li", ["hel-toc-empty"], o.empty ?? "No entries");
    for (const item of items) {
      const depth = String(level(item) - 1);
      const row = make(make(list, "li", []), "button", ["hel-toc-item"]);
      make(row, "span", ["hel-toc-text"], item.text);
      row.setAttribute("type", "button");
      row.dataset.id = item.id;
      row.style.setProperty("--hel-toc-depth", depth);
      row.addEventListener("click", () => o.onSelect?.(item.id));
      const tick = make(ticks, "span", ["hel-toc-tick"]);
      tick.dataset.id = item.id;
      tick.style.setProperty("--hel-toc-depth", depth);
    }
    mark(true);
  };

  /** Marks the active entry and its tick; with `reveal`, scrolls a list that scrolls so the entry is in it. */
  const mark = (reveal: boolean): void => {
    for (const node of el.querySelectorAll<HTMLElement>(".hel-toc-item, .hel-toc-tick")) {
      const on = node.dataset.id === active;
      node.classList.toggle("is-active", on);
      if (!node.classList.contains("hel-toc-item")) continue;
      if (on) node.setAttribute("aria-current", "location");
      else node.removeAttribute("aria-current");
      if (on && reveal && list.scrollHeight > list.clientHeight) {
        const r = node.getBoundingClientRect();
        const box = list.getBoundingClientRect();
        if (r.top < box.top) list.scrollTop -= box.top - r.top;
        else if (r.bottom > box.bottom) list.scrollTop += r.bottom - box.bottom;
      }
    }
  };

  const setCollapsed = (next: boolean): void => {
    collapsed = next;
    el.classList.toggle("is-collapsed", collapsed && variant === "panel");
    list.hidden = collapsed && variant === "panel";
    head.querySelector(".hel-toc-toggle")?.setAttribute("aria-expanded", String(!collapsed));
  };

  /** The head is drawn again only when the variant changes; a button in it that had focus hands it to the new head. */
  let drawn: TocVariant | null = null;
  const setVariant = (next: TocVariant): void => {
    variant = next;
    el.classList.toggle("is-panel", variant === "panel");
    el.classList.toggle("is-ticks", variant === "ticks");
    if (drawn !== variant) {
      const focused = head.contains(el.ownerDocument.activeElement);
      drawHead();
      drawn = variant;
      if (focused) head.querySelector<HTMLElement>("button")?.focus();
    }
    setCollapsed(collapsed);
  };

  setVariant(variant);
  drawItems();
  return {
    el,
    setItems: (next) => {
      items = next;
      drawItems();
    },
    setActive: (id) => {
      active = id;
      mark(true);
    },
    setVariant,
    setCollapsed,
  };
}
