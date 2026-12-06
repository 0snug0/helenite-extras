import { button, type ButtonHandle } from "./button";
import { watchFormat, type FormatWatch } from "./format";
import { make } from "./states";

export interface MasterDetailOptions {
  /** From this width of the block itself (px) the list and the item sit side by side; below it one shows at a time. Default 600. */
  splitFrom?: number;
  /** The list pane's width when side by side, px. Default 280. */
  masterWidth?: number;
  /** Starts with an item open. */
  open?: boolean;
  /**
   * Back was pressed (one pane at a time, an item open). The caller goes back: `setOpen(false)`, or `history.back()`
   * when each item is a page in the browser's or the tab's history.
   */
  onBack: () => void;
  /** The layout changed: `true` when one pane shows at a time. */
  onLayout?: (single: boolean) => void;
}

export interface MasterDetailHandle {
  /** `hel-master-detail`, with `data-layout` `split` or `single` and `is-open` while an item is open. */
  el: HTMLElement;
  /** Above the list, outside its scroll: the list's title and actions. Hidden while empty. */
  masterHeader: HTMLElement;
  /** The list. Scrolls on its own; its scroll is kept while an item covers it. */
  master: HTMLElement;
  /** Above the item, outside its scroll: Back (only when one pane shows), then the item's title and actions. */
  detailHeader: HTMLElement;
  /** The open item. Scrolls on its own. */
  detail: HTMLElement;
  /** The Back button at the start of `detailHeader`; shown only when one pane shows and an item is open. */
  back: ButtonHandle;
  /** One pane at a time (the block is narrower than `splitFrom`). */
  readonly single: boolean;
  readonly open: boolean;
  /** Whether an item is open: when one pane shows, the item replaces the list (and the list's scroll comes back with it). */
  setOpen(open: boolean): void;
  /** Measures again now. */
  refresh(): void;
  stop(): void;
}

/**
 * A list and the item it opens. Side by side when the block is wide enough; narrower, the list fills it and opening an
 * item replaces the list, with a Back button in the item's header. The layout follows the block's own width, not the
 * window's, so it works in a side panel as well as a full page.
 */
export function masterDetail(parent: HTMLElement, o: MasterDetailOptions): MasterDetailHandle {
  const el = make(parent, "div", ["hel-master-detail"]);
  if (o.masterWidth) el.style.setProperty("--hel-master-width", `${o.masterWidth}px`);
  const pane = (cls: string): HTMLElement => make(el, "div", ["hel-master-detail-pane", cls]);
  const left = pane("hel-master-detail-master");
  const masterHeader = make(left, "div", ["hel-master-detail-header"]);
  const master = make(left, "div", ["hel-master-detail-body"]);
  const right = pane("hel-master-detail-detail");
  const detailHeader = make(right, "div", ["hel-master-detail-header"]);
  const back = button(detailHeader, { variant: "icon", icon: "chevron-left", label: "Back", onClick: () => o.onBack() });
  back.el.classList.add("hel-master-detail-back");
  const detail = make(right, "div", ["hel-master-detail-body"]);

  let open = !!o.open;
  let single = false;
  /** The list's scroll while an item covers it: a hidden pane loses its own. */
  let listScroll = 0;

  const paint = (): void => {
    el.dataset.layout = single ? "single" : "split";
    el.classList.toggle("is-open", open);
    back.el.hidden = !(single && open);
  };
  const watch: FormatWatch<"single" | "split"> = watchFormat(el, (format) => {
    const was = single;
    single = format === "single";
    if (single && !was && open) listScroll = master.scrollTop;
    paint();
    if (!single && was && open) master.scrollTop = listScroll;
    if (single !== was) o.onLayout?.(single);
  }, { formats: { single: 0, split: o.splitFrom ?? 600 } });
  single = watch.format === "single";
  paint();

  return {
    el, masterHeader, master, detailHeader, detail, back,
    get single() { return single; },
    get open() { return open; },
    setOpen(next: boolean) {
      if (next === open) return;
      if (next && single) listScroll = master.scrollTop;
      open = next;
      paint();
      if (!next && single) master.scrollTop = listScroll;
    },
    refresh: () => watch.refresh(),
    stop: () => watch.stop(),
  };
}
