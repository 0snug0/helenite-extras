import { button } from "./button";
import { renderIcon } from "./icons";
import { make, statusDot, type Tone } from "./states";

/** One entry: `level` 1 is a top heading, 2 sits under it, and so on (default 1). */
export interface TocItem {
  id: string;
  text: string;
  level?: number;
  /**
   * A group row: it shows a chevron and folds the deeper entries that follow it, up to the next entry at its own level
   * or above. Choosing it folds or unfolds; it does not call `onSelect`.
   */
  group?: boolean;
  /** A dot after the text, to mark the entry (something new in it). `label` is what a screen reader says; `tone` defaults to `accent`. */
  dot?: { label: string; tone?: Tone };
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
  /** The ids of the groups that start folded. A group holding the active entry is open whatever this says. */
  collapsedGroups?: string[];
  /** Called after a group row is folded or unfolded by the reader, so you can keep the state (and hand it back as `collapsedGroups`). */
  onGroupToggle?: (id: string, collapsed: boolean) => void;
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
  setCollapsedGroups(ids: string[]): void;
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
  let folded = new Set(o.collapsedGroups ?? []);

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
      if (item.group) {
        row.classList.add("is-group");
        renderIcon(make(row, "span", ["hel-toc-group-chevron"]), "chevron-down");
      }
      make(row, "span", ["hel-toc-text"], item.text);
      if (item.dot) {
        row.classList.add("has-dot");
        statusDot(row, item.dot.tone ?? "accent", item.dot.label);
      }
      row.setAttribute("type", "button");
      row.dataset.id = item.id;
      row.style.setProperty("--hel-toc-depth", depth);
      if (item.group) {
        row.addEventListener("click", () => toggleGroup(item.id));
        row.addEventListener("keydown", (e) => {
          const open = row.getAttribute("aria-expanded") === "true";
          if ((e.key === "ArrowLeft" && open) || (e.key === "ArrowRight" && !open)) {
            e.preventDefault();
            toggleGroup(item.id);
          }
        });
      } else {
        row.addEventListener("click", () => o.onSelect?.(item.id));
      }
      const tick = make(ticks, "span", ["hel-toc-tick"]);
      tick.dataset.id = item.id;
      tick.style.setProperty("--hel-toc-depth", depth);
    }
    fold();
    mark(true);
  };

  /** The groups above each entry, nearest last: a group holds the deeper entries after it, up to the next at its level or above. */
  const groupsOver = (): string[][] => {
    const open: TocItem[] = [];
    return items.map((item) => {
      while (open.length && level(open[open.length - 1]) >= level(item)) open.pop();
      const over = open.map((g) => g.id);
      if (item.group) open.push(item);
      return over;
    });
  };

  /** The groups the active entry sits under, which stay open whatever was asked. */
  const heldOpen = (over: string[][]): Set<string> => {
    const at = items.findIndex((item) => item.id === active);
    return new Set(at < 0 ? [] : over[at]);
  };

  /**
   * Hides the entries under a folded group and says on each group row whether it is open. The ticks' list folds
   * nothing: its group rows are plain labels.
   */
  const fold = (): void => {
    const over = groupsOver();
    const held = heldOpen(over);
    const shut = (id: string): boolean => variant === "panel" && folded.has(id) && !held.has(id);
    const rows = list.querySelectorAll<HTMLButtonElement>(".hel-toc-item");
    items.forEach((item, i) => {
      const row = rows[i];
      if (!row) return;
      (row.parentElement as HTMLElement).hidden = over[i].some(shut);
      if (!item.group) return;
      row.disabled = variant !== "panel";
      if (variant === "panel") row.setAttribute("aria-expanded", String(!shut(item.id)));
      else row.removeAttribute("aria-expanded");
    });
  };

  /** A group row was chosen: fold or unfold it and say so. One that holds the active entry stays open. */
  const toggleGroup = (id: string): void => {
    if (variant !== "panel" || heldOpen(groupsOver()).has(id)) return;
    const next = !folded.has(id);
    if (next) folded.add(id);
    else folded.delete(id);
    fold();
    o.onGroupToggle?.(id, next);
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
    fold();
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
      fold();
      mark(true);
    },
    setVariant,
    setCollapsed,
    setCollapsedGroups: (ids) => {
      folded = new Set(ids);
      fold();
    },
  };
}
