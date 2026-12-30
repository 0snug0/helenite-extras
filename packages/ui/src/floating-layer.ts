// What `ui.floatingButton` and `ui.floatingBox` share when both float over the same parent.
import { button } from "./button";
import type { FloatingTitle } from "./floating";
import { renderIcon } from "./icons";
import { make, statusDot } from "./states";

const LAYER = "hel-floating";
const BOX = "is-box";
/** Sent to the document when a floating button's tab moves, shows or hides: a layer can be put into another parent. */
const TAB_CHANGED = "hel-floating-tab";

const layers = (parent: Element): HTMLElement[] => [...parent.children].filter((x): x is HTMLElement => x.classList.contains(LAYER));

/** Puts the layer over the other floating ones of its parent: at once, and whenever it is pressed or takes the focus. */
export function frontWhenUsed(layer: HTMLElement): () => void {
  const front = (): void => {
    for (const x of layer.parentElement ? layers(layer.parentElement) : []) x.classList.toggle("is-front", x === layer);
  };
  layer.addEventListener("pointerdown", front, true);
  layer.addEventListener("focusin", front);
  return front;
}

/** The floating button says that its tab moved, showed or hid. */
export function tellTab(layer: HTMLElement): void {
  const doc = layer.ownerDocument;
  doc.dispatchEvent(new (doc.defaultView ?? window).CustomEvent(TAB_CHANGED));
}

export interface TabWatch {
  look(): void;
  stop(): void;
}

/** Calls `draw` with where the floating button beside `layer` has its tab, 0 to 100, or null when it shows none: now and on every change. */
export function watchTab(layer: HTMLElement, draw: (at: number | null) => void): TabWatch {
  const look = (): void => {
    const other = layer.parentElement ? layers(layer.parentElement).find((x) => !x.classList.contains(BOX)) : undefined;
    const tab = other?.querySelector<HTMLElement>(":scope > .hel-floating-button");
    draw(other && tab && !tab.hidden && tab.style.display !== "none" ? Number(other.style.getPropertyValue("--hel-floating-at")) : null);
  };
  const doc = layer.ownerDocument;
  doc.addEventListener(TAB_CHANGED, look);
  look();
  return { look, stop: () => doc.removeEventListener(TAB_CHANGED, look) };
}

/** Draws a panel's title into `el`, in place of the one there. */
export function drawTitle(el: HTMLElement, t: FloatingTitle): void {
  el.replaceChildren();
  const box = t.onClick ? button(el, { label: t.label, onClick: t.onClick }).el : make(el, "div", []);
  box.classList.add("hel-floating-name");
  if (t.tone) statusDot(box, t.tone, t.statusLabel ?? "", { pulse: t.pulse });
  make(box, "span", ["hel-floating-name-text"], t.text);
  if (!t.onClick) return;
  const chevron = make(box, "span", ["hel-floating-chevron"]);
  chevron.setAttribute("aria-hidden", "true");
  renderIcon(chevron, "chevron-down");
}
