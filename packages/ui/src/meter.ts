import { make, type Tone } from "./states";

interface MeterBase {
  /** What is measured ("Context", "5h"). Also the bar's accessible name. */
  label: string;
  /** How full, 0 to 100 (clamped). Leave out when only the text is known: no bar is drawn. */
  value?: number;
  /** A faint line under the meter ("resets in 3d"). Not drawn by a `bar` or a `ring`. */
  sub?: string;
  /** Colours the bar's fill. `default` is muted. */
  tone?: Tone;
  title?: string;
  /** A tick across the bar at another share of it, 0 to 100 (clamped): how much of a quota's time has passed. Not drawn by a `ring`, or without a value. */
  mark?: number;
  /** What the mark says ("47% of the time passed"), added to what a screen reader hears. */
  markText?: string;
}

export type MeterOptions = MeterBase & (
  | {
      /** `inline` (the default): label, short bar and reading on one line. `stacked`: label and reading above a full-width bar. */
      layout?: "inline" | "stacked";
      /** The reading in words ("40k / 200k", "42%"). */
      text: string;
    }
  | {
      /** Only the full-width bar, for a table cell. */
      layout: "bar";
      /** The reading in words, announced; shown beside the bar with `showText`. */
      text?: string;
      showText?: boolean;
    }
  | {
      /** Only a small ring, for an icon-sized place. With no value it is an empty ring: still checking, or unknown. */
      layout: "ring";
      /** The reading in words, announced and never shown. */
      text?: string;
    }
);

function drawBar(parent: HTMLElement, tag: "span" | "div", o: MeterOptions): void {
  // A progressbar needs a value, so a reading without one is left as plain text.
  if (o.value === undefined || !Number.isFinite(o.value)) return;
  const pct = Math.min(100, Math.max(0, o.value));
  const bar = make(parent, tag, ["hel-meter-bar"]);
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", o.label);
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", String(Math.round(pct)));
  const mark = o.layout !== "ring" && o.mark !== undefined && Number.isFinite(o.mark) ? Math.min(100, Math.max(0, o.mark)) : null;
  // The words replace the announced number, so a mark on a bar with no reading keeps it.
  const said = mark !== null && o.markText ? `${o.text || `${Math.round(pct)}%`}, ${o.markText}` : o.text;
  if (said) bar.setAttribute("aria-valuetext", said);
  const fill = make(bar, tag, ["hel-meter-fill"]);
  if (o.layout === "ring") fill.style.setProperty("--hel-meter-value", `${pct}%`);
  else fill.style.width = `${pct}%`;
  if (mark !== null) make(bar, tag, ["hel-meter-mark"]).style.insetInlineStart = `${mark}%`;
}

/** The ring of a reading that is not known: its track, which says so in words. */
function drawEmptyRing(parent: HTMLElement, o: MeterOptions): void {
  const ring = make(parent, "div", ["hel-meter-bar"]);
  ring.setAttribute("role", "img");
  ring.setAttribute("aria-label", [o.label, o.text].filter(Boolean).join(", "));
}

/** A labelled usage meter (a quota, a budget, a context window). */
export function meter(parent: HTMLElement, o: MeterOptions): HTMLElement {
  const layout = o.layout ?? "inline";
  const tag = layout === "inline" ? "span" : "div";
  const el = make(parent, tag, ["hel-meter", `is-${o.tone ?? "default"}`, ...(layout === "inline" ? [] : [`is-${layout}`])]);
  if (o.title) el.title = o.title;
  if (o.layout === "bar") {
    drawBar(el, tag, o);
    if (o.showText) {
      el.classList.add("has-text");
      make(el, "span", ["hel-meter-text"], o.text ?? "–");
    }
    return el;
  }
  if (o.layout === "ring") {
    drawBar(el, tag, o);
    if (!el.firstElementChild) drawEmptyRing(el, o);
    return el;
  }
  const head = layout === "stacked" ? make(el, tag, ["hel-meter-head"]) : el;
  make(head, "span", ["hel-meter-label"], o.label);
  // Inline, the reading follows the bar; stacked, it ends the head and the bar goes under both.
  if (layout === "inline") drawBar(el, tag, o);
  make(head, "span", ["hel-meter-text"], o.text);
  if (layout === "stacked") drawBar(el, tag, o);
  if (o.sub) make(el, tag, ["hel-meter-sub"], o.sub);
  return el;
}
