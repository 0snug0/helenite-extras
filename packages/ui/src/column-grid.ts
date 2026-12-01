import { make } from "./states";

export interface ColumnGridOptions {
  /** The narrowest a column gets, in px, before there is one fewer. Default 240. */
  min?: number;
}

/** Blocks side by side, as many to a row as fit, re-wrapping as the panel is resized. CSS only: nothing is redrawn. */
export function columnGrid(parent: HTMLElement, o: ColumnGridOptions = {}): HTMLElement {
  const el = make(parent, "div", ["hel-column-grid"]);
  if (o.min !== undefined) el.style.setProperty("--hel-column-min", `${o.min}px`);
  return el;
}
