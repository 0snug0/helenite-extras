// Which pane a view is drawn in, and whether it should draw its compact design there. DOM only, so it works in a
// plugin (the dock is an ancestor with Obsidian's own class) and in a sandboxed app (the host says the placement on
// <html>), with no `app` needed.

/** The main area (a tab, a popout window), a side panel, the bottom dock, or an app embedded in a note. */
export type PaneRegion = "main" | "sidebar" | "bottom" | "embed";

export interface Pane {
  region: PaneRegion;
  /** Which side panel. Null outside a side panel, and in an app's frame, which is not told the side. */
  side: "left" | "right" | null;
  /** Draw the compact design: in a side panel, or where the view is narrower than `compactBelow`. */
  compact: boolean;
  /** The element's width in px; 0 while it has none (a closed panel, a background tab). */
  width: number;
}

export interface PaneOptions {
  /** A view narrower than this is compact wherever it is. Default 400; 0 leaves only the side panels compact. */
  compactBelow?: number;
}

export interface PaneWatch {
  /** The pane as of the last look. */
  readonly pane: Pane;
  /** Looks again now. Call it from a view's `onResize()`, which Helenite calls after a tab is moved. */
  refresh(): void;
  stop(): void;
}

const COMPACT_BELOW = 400;
/** A view that is narrow stays compact until it is this much past the line: one design may have a scrollbar the other lacks. */
const SLACK = 16;
/** `data-placement` on an app frame's <html>, as the app host sets it. */
const PLACEMENTS: Record<string, PaneRegion> = { sidebar: "sidebar", dock: "bottom", embed: "embed", tab: "main", job: "main" };

type Where = Pick<Pane, "region" | "side">;

/** Where the element is, or null when nothing around it says. */
function where(el: Element): Where | null {
  if (el.closest(".mod-left-split")) return { region: "sidebar", side: "left" };
  if (el.closest(".mod-right-split")) return { region: "sidebar", side: "right" };
  if (el.closest(".mod-bottom-split")) return { region: "bottom", side: null };
  if (el.closest(".mod-root")) return { region: "main", side: null };
  const region = PLACEMENTS[el.ownerDocument.documentElement.dataset.placement ?? ""];
  return region ? { region, side: null } : null;
}

function pane(at: Where | null, width: number, o: PaneOptions, slack = 0): Pane {
  const { region, side } = at ?? { region: "main" as const, side: null };
  const below = o.compactBelow ?? COMPACT_BELOW;
  const compact = region === "sidebar" || (below > 0 && width > 0 && width < below + slack);
  return { region, side, compact, width };
}

/** The pane `el` (a view's `contentEl`, an app's root) is in now. */
export function paneContext(el: HTMLElement, o: PaneOptions = {}): Pane {
  return pane(where(el), el.clientWidth, o);
}

/**
 * Calls `onChange` when the view moves to another region or side, or crosses the compact width; not for other changes
 * of width. It looks when the element is resized, when an app frame's placement changes and on `refresh()`. A hidden
 * element keeps its last width, so closing a panel does not change the design.
 */
export function watchPane(el: HTMLElement, onChange: (pane: Pane, previous: Pane) => void, o: PaneOptions = {}): PaneWatch {
  let current = paneContext(el, o);
  let width = current.width;
  let stopped = false;
  const refresh = (): void => {
    if (stopped) return;
    const at = where(el);
    // Taken out of the page (between two panes, or closing): nothing to tell.
    if (!at && !el.isConnected) return;
    width = el.clientWidth || width;
    const previous = current;
    // Only for a view the width made narrow: one coming out of a side panel is judged by the plain line.
    const slack = previous.compact && previous.region !== "sidebar" ? SLACK : 0;
    current = { ...pane(at, width, o, slack), width: el.clientWidth };
    if (current.region !== previous.region || current.side !== previous.side || current.compact !== previous.compact) onChange(current, previous);
  };
  const win = el.ownerDocument.defaultView;
  const sizes = win?.ResizeObserver ? new win.ResizeObserver(refresh) : null;
  sizes?.observe(el);
  const placement = win?.MutationObserver ? new win.MutationObserver(refresh) : null;
  placement?.observe(el.ownerDocument.documentElement, { attributes: true, attributeFilter: ["data-placement"] });
  return {
    get pane() { return current; },
    refresh,
    stop() {
      stopped = true;
      sizes?.disconnect();
      placement?.disconnect();
    },
  };
}
