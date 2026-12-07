// ui.tooltip: the Helenite hover label for places the host's tooltip does not reach (vault app frames, web pages).
// One tip per document, in the theme's `.tooltip` look, shown half a second after the pointer rests on something. It
// wraps to min(--tooltip-max-width, 100vw - 8px), keeps 4 px inside every edge of the viewport and goes above its
// target when there is no room below, so it is never cut at the frame's or pane's border.
//
// The state lives on the document under a Symbol.for key, not in this module: an app frame installs one copy of this
// part and an app may bundle another (through @helenite/ui-kit), and both must share the one tip and the one install.

/** How long the pointer rests on something before its tooltip shows, in ms. */
export const TOOLTIP_DELAY = 500;
/** Within this long of a tip closing, the next one shows at once (moving along a toolbar). */
const WARM_MS = 300;
/** The least distance between a tip and the viewport's edge, in px. */
const EDGE = 4;
const STATE = Symbol.for("helenite.ui.tooltip");
/** Holds an element's `title` while it is hovered, so the browser's own slow tooltip does not show as well. */
const BORROWED = "data-tooltip-title";
/** Elements that may own a label: an explicit tip, a title, a borrowed title, or a labelled button. */
const OWNER = `[data-tip], [title], [${BORROWED}], button[aria-label], [role="button"][aria-label], .clickable-icon[aria-label]`;

export interface TooltipRect {
  left: number;
  width: number;
  top: number;
  bottom: number;
}

export interface TooltipInstallOptions {
  /** The wait before a tip shows, in ms. Default {@link TOOLTIP_DELAY}. */
  delay?: number;
}

interface DocState {
  el: HTMLElement | null;
  owner: unknown;
  hiddenAt: number;
  stop: (() => void) | null;
}

function stateOf(doc: Document): DocState {
  const d = doc as unknown as Record<symbol, DocState>;
  return (d[STATE] ??= { el: null, owner: null, hiddenAt: -Infinity, stop: null });
}

/**
 * Where a tip of size `tip` goes for a target at `target` in a view of size `view` (all px): below and centred, above
 * when there is no room below, and at least 4 px inside every edge. A tip wider or taller than the view starts at 4.
 */
export function tooltipPosition(
  target: TooltipRect,
  tip: { width: number; height: number },
  view: { width: number; height: number },
  gap = 6,
): { left: number; top: number; above: boolean } {
  const clamp = (v: number, size: number, span: number) => Math.max(EDGE, Math.min(v, span - size - EDGE));
  const left = clamp(target.left + target.width / 2 - tip.width / 2, tip.width, view.width);
  let top = target.bottom + gap;
  let above = false;
  if (top + tip.height > view.height - EDGE && target.top - tip.height - gap >= EDGE) {
    top = target.top - tip.height - gap;
    above = true;
  }
  return { left, top: clamp(top, tip.height, view.height), above };
}

function isIconButton(el: Element): boolean {
  const button = el.tagName === "BUTTON" || el.getAttribute("role") === "button" || el.classList.contains("clickable-icon");
  return button && !(el.textContent ?? "").trim();
}

/** The text `el` gives: `data-tip`, else its title (or the title it lent), else an icon-only button's aria-label. */
export function tooltipText(el: Element): string {
  const own = el.getAttribute("data-tip") ?? el.getAttribute("title") ?? el.getAttribute(BORROWED);
  if (own) return own;
  return isIconButton(el) ? el.getAttribute("aria-label") ?? "" : "";
}

/** The element at or a few levels above `target` whose text is cut by an ellipsis or a line clamp, with its whole text. */
function cutTextAt(target: Element): { el: HTMLElement; text: string } | null {
  let el = target as HTMLElement | null;
  for (let depth = 0; el && depth < 4; depth++, el = el.parentElement) {
    if (el === el.ownerDocument.body || !el.style) return null;
    if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return null;
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    if (!style) return null;
    const clamp = style.getPropertyValue("-webkit-line-clamp");
    const cut = (clamp && clamp !== "none" && el.scrollHeight > el.clientHeight + 1) || (style.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1);
    if (!cut) continue;
    const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    return text ? { el, text } : null;
  }
  return null;
}

/**
 * Shows `text` for `at` (an element, or a viewport rectangle) in the document's one tip, replacing any other. `owner`
 * marks who showed it, so {@link hideTooltip} with the same owner hides only its own. No text hides the tip.
 */
export function showTooltip(at: Element | TooltipRect, text: string, opts: { document?: Document; owner?: unknown } = {}): HTMLElement | null {
  const isEl = (v: Element | TooltipRect): v is Element => typeof (v as Element).getBoundingClientRect === "function";
  const doc = opts.document ?? (isEl(at) ? at.ownerDocument : document);
  if (!text) {
    hideTooltip(doc);
    return null;
  }
  const s = stateOf(doc);
  if (!s.el) {
    s.el = doc.createElement("div");
    s.el.className = "tooltip hel-tooltip";
    s.el.setAttribute("role", "tooltip");
  }
  const el = s.el;
  s.owner = opts.owner ?? null;
  el.textContent = text;
  el.style.left = "0px";
  el.style.top = "0px";
  if (!el.isConnected) doc.body.append(el);
  const r = isEl(at) ? at.getBoundingClientRect() : at;
  const win = doc.defaultView;
  const box = el.getBoundingClientRect();
  const pos = tooltipPosition(r, box, { width: win?.innerWidth ?? box.width, height: win?.innerHeight ?? box.height });
  el.classList.toggle("mod-top", pos.above);
  el.classList.toggle("mod-bottom", !pos.above);
  el.style.left = `${pos.left}px`;
  el.style.top = `${pos.top}px`;
  return el;
}

/** Hides the document's tip; given `owner`, only when that owner showed it (one caller never hides another's tip). */
export function hideTooltip(doc: Document = document, owner?: unknown): void {
  const s = stateOf(doc);
  if (!s.el?.isConnected || (owner !== undefined && s.owner !== owner)) return;
  s.el.remove();
  s.owner = null;
  s.hiddenAt = Date.now();
}

/**
 * Shows a tooltip for everything under `root` (an element or a whole document): any `title`, `data-tip`, icon-only
 * button's `aria-label`, and text cut short by an ellipsis, with no code per element. `data-tip=""` turns an
 * element's tip off, and a tip another caller showed with {@link showTooltip} and an owner is not replaced. Returns what stops it. A
 * document gets one install: a second (another copy of this part) does nothing and returns a no-op.
 */
export function installTooltips(root: Document | Element, opts: TooltipInstallOptions = {}): () => void {
  const doc = root.nodeType === 9 ? (root as Document) : (root as Element).ownerDocument;
  const win = doc.defaultView;
  const s = stateOf(doc);
  if (s.stop || !win) return () => {};
  const delay = opts.delay ?? TOOLTIP_DELAY;
  const owner = {};
  let timer = 0;
  let current: Element | null = null;
  let restore: (() => void) | null = null;

  const hide = () => {
    win.clearTimeout(timer);
    timer = 0;
    current = null;
    restore?.();
    restore = null;
    hideTooltip(doc, owner);
  };
  // The title moves to data-tooltip-title while the pointer is on it, and back on leaving (code that reads it still can).
  const borrow = (el: Element) => {
    const title = el.getAttribute("title");
    if (!title) return;
    el.removeAttribute("title");
    el.setAttribute(BORROWED, title);
    restore = () => {
      el.removeAttribute(BORROWED);
      if (!el.hasAttribute("title")) el.setAttribute("title", title);
    };
  };
  const onOver = (e: Event) => {
    const target = e.target as Element | null;
    if (!target?.closest || !root.contains(target)) return;
    const labelled = target.closest(OWNER);
    const el = labelled && root.contains(labelled) ? labelled : cutTextAt(target)?.el ?? null;
    if (el === current) return;
    hide();
    if (!el) return;
    const text = el === labelled ? tooltipText(el) : cutTextAt(target)?.text ?? "";
    if (!text) return;
    borrow(el);
    current = el;
    const show = () => {
      timer = 0;
      // A tip another caller is showing (an app's own, for a calendar card say) is left alone.
      const other = s.el?.isConnected && s.owner !== null && s.owner !== owner;
      if (current === el && el.isConnected && !other) showTooltip(el, text, { owner });
    };
    const warm = s.el?.isConnected || Date.now() - s.hiddenAt < WARM_MS;
    if (warm || delay <= 0) show();
    else timer = win.setTimeout(show, delay);
  };
  const onOut = (e: Event) => {
    if (current && !current.contains((e as MouseEvent).relatedTarget as Node | null)) hide();
  };

  doc.addEventListener("mouseover", onOver, true);
  doc.addEventListener("mouseout", onOut, true);
  doc.addEventListener("mousedown", hide, true);
  doc.addEventListener("keydown", hide, true);
  win.addEventListener("scroll", hide, true);
  win.addEventListener("blur", hide);
  const stop = () => {
    doc.removeEventListener("mouseover", onOver, true);
    doc.removeEventListener("mouseout", onOut, true);
    doc.removeEventListener("mousedown", hide, true);
    doc.removeEventListener("keydown", hide, true);
    win.removeEventListener("scroll", hide, true);
    win.removeEventListener("blur", hide);
    hide();
    if (s.stop === stop) s.stop = null;
  };
  s.stop = stop;
  return stop;
}
