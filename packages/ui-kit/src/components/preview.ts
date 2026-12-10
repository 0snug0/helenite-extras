import { button, popover, type ButtonHandle, type PopoverHandle } from "@helenite/ui";
import { h } from "../dom";

/** What a preview acts out: a screens choice (a window that changes width) or a widget size (a click that opens the full view). */
export type PreviewScene = "reactive" | "desktop" | "mobile" | "small" | "medium" | "large";

export interface PreviewButtonOptions {
  /** The button's accessible name, such as "Show what Small looks like". */
  label: string;
  scene: PreviewScene;
  /** Under the animation: what it is, then one sentence about it. */
  title: string;
  caption: string;
}

/** The wait before a hover opens the preview, and before it closes once the pointer has left, in ms. */
const OPEN_MS = 150;
const CLOSE_MS = 150;

const part = (name: string, ...kids: Node[]) => h("div", { cls: `hel-preview-${name}` }, ...kids);
/** Placeholder lines of text, each a percentage wide. */
const lines = (...widths: number[]) => widths.map((w) => h("i", { style: { width: `${w}%` } }));
const blocks = (n: number) => Array.from({ length: n }, () => h("b"));

function screensScene(): Node[] {
  return [part("window", h("i"), part("grid", ...blocks(4)))];
}

function widgetScene(scene: PreviewScene): Node[] {
  const tab = part("tabs", ...blocks(1));
  const card = part("card", part("score", h("b"), h("i"), h("b")));
  if (scene !== "small") card.append(part("extra", ...lines(100, 100, 100)));
  if (scene === "large") card.append(part("tabrow", ...lines(100, 100, 100)), part("extra", ...lines(100, 80, 100, 70, 90)));
  return [
    part("left", ...lines(90, 70, 80, 55, 75)),
    part("main", tab, part("lines", ...lines(60, 90, 80, 85, 50, 70)), part("full", ...lines(45, 90, 80, 90, 60))),
    part("right", card),
    h("span", { cls: "hel-preview-cursor" }),
  ];
}

/**
 * A small, looping drawing of a Helenite window showing what a layout choice means. Decorative (say it in words beside
 * it); with reduced motion it holds its final picture.
 */
export function layoutPreview(parent: HTMLElement, o: { scene: PreviewScene }): HTMLElement {
  const screens = o.scene === "reactive" || o.scene === "desktop" || o.scene === "mobile";
  const el = h("div", { cls: ["hel-preview", screens ? "is-screens" : "is-widget", `is-${o.scene}`], attr: { "aria-hidden": "true" } });
  el.append(...(screens ? screensScene() : widgetScene(o.scene)));
  parent.append(el);
  return el;
}

/**
 * A play button that opens an animated preview of a choice, on hover, focus or click. It closes when the pointer and
 * focus have both left, on Escape or on a click outside. Put it in a `choiceList` option's `trailing` slot.
 */
export function previewButton(parent: HTMLElement, o: PreviewButtonOptions): ButtonHandle {
  const b = button(parent, { icon: "circle-play", label: o.label, variant: "icon" });
  const el = b.el;
  // The preview is this button's hover text: the frame's tooltip would sit on top of it.
  el.dataset.tip = "";
  el.setAttribute("aria-haspopup", "dialog");
  el.setAttribute("aria-expanded", "false");
  const win = () => el.ownerDocument.defaultView ?? window;
  let open: PopoverHandle | null = null;
  let hovered = false;
  let focused = false;
  let opening = 0;
  let closing = 0;
  const stopTimers = () => {
    win().clearTimeout(opening);
    win().clearTimeout(closing);
  };

  const show = () => {
    stopTimers();
    if (open || !el.isConnected) return;
    const p = popover(el, { width: 260, focus: false, label: o.title, onClose: () => { open = null; el.setAttribute("aria-expanded", "false"); gone.disconnect(); } });
    layoutPreview(p.body, { scene: o.scene });
    p.body.append(h("div", { cls: "hel-preview-title", text: o.title }), h("div", { cls: "hel-preview-caption", text: o.caption }));
    p.el.addEventListener("mouseenter", enter);
    p.el.addEventListener("mouseleave", leave);
    open = p;
    el.setAttribute("aria-expanded", "true");
    // A redraw can remove the button under the pointer, which sends no mouseleave.
    const gone = new (win().MutationObserver)(() => { if (!el.isConnected) p.close(); });
    gone.observe(el.ownerDocument.body, { childList: true, subtree: true });
  };
  const hideSoon = () => {
    stopTimers();
    closing = win().setTimeout(() => { if (!hovered && !focused) open?.close(); }, CLOSE_MS);
  };
  const enter = () => {
    hovered = true;
    stopTimers();
    if (!open) opening = win().setTimeout(show, OPEN_MS);
  };
  const leave = () => {
    hovered = false;
    hideSoon();
  };
  el.addEventListener("mouseenter", enter);
  el.addEventListener("mouseleave", leave);
  el.addEventListener("focus", () => { focused = true; show(); });
  el.addEventListener("blur", () => { focused = false; hideSoon(); });
  el.addEventListener("click", (e) => { e.stopPropagation(); show(); });
  return b;
}
