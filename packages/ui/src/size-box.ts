// A small box in the top corner that says a size, with buttons to step it and to reset it: a zoom, or a text size.
import { button, type ButtonHandle } from "./button";
import { make } from "./states";

/** How long the box stays after the last `show`, unless the pointer is on it. */
export const SIZE_BOX_MS = 2000;

export interface SizeBoxOptions {
  /** The box's accessible name ("Page size"). */
  label: string;
  /** The names and tooltips of the two icon buttons ("Zoom out", "Zoom in"). */
  smallerLabel: string;
  largerLabel: string;
  onSmaller: () => void;
  onLarger: () => void;
  onReset: () => void;
}

export interface SizeBoxHandle {
  /** The box, while it is shown. */
  readonly el: HTMLElement | null;
  /** Draws the box (or keeps it) with this size, and starts its time again. `atMin` and `atMax` turn a button off. */
  show(value: string, o?: { atMin?: boolean; atMax?: boolean }): void;
  remove(): void;
}

/** The box goes in the top end corner of `parent`, which is asked each time it is drawn and is made a positioned element. */
export function sizeBox(parent: () => HTMLElement, o: SizeBoxOptions): SizeBoxHandle {
  let el: HTMLElement | null = null;
  let value!: HTMLElement;
  let smaller!: ButtonHandle;
  let larger!: ButtonHandle;
  let timer = 0;
  let held = false;

  const stop = (): void => {
    el?.ownerDocument.defaultView?.clearTimeout(timer);
  };
  const remove = (): void => {
    stop();
    held = false;
    el?.remove();
    el = null;
  };
  /** Gone after a while, unless the pointer is on it. */
  const wait = (): void => {
    stop();
    if (!held) timer = el!.ownerDocument.defaultView!.setTimeout(remove, SIZE_BOX_MS);
  };
  const draw = (): HTMLElement => {
    remove();
    const host = parent();
    host.classList.add("hel-size-box-host");
    const box = make(host, "div", ["hel-size-box"]);
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", o.label);
    smaller = button(box, { variant: "icon", icon: "minus", label: o.smallerLabel, onClick: () => o.onSmaller() });
    value = make(box, "span", ["hel-size-box-value"]);
    value.setAttribute("aria-live", "polite");
    larger = button(box, { variant: "icon", icon: "plus", label: o.largerLabel, onClick: () => o.onLarger() });
    button(box, { text: "Reset", onClick: () => o.onReset() });
    box.addEventListener("pointerenter", () => { held = true; stop(); });
    box.addEventListener("pointerleave", () => { held = false; wait(); });
    el = box;
    return box;
  };

  return {
    get el() {
      return el;
    },
    show(text, { atMin = false, atMax = false } = {}) {
      if (!el?.isConnected) draw();
      value.textContent = text;
      smaller.setDisabled(atMin);
      larger.setDisabled(atMax);
      wait();
    },
    remove,
  };
}
