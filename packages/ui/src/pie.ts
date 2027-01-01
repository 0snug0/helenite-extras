import { make } from "./states";

export interface PieSlice {
  /** What the slice is ("Opus 5.5"). */
  label: string;
  /** Its size. Zero, negative or non-finite draws no slice (it still takes its colour). */
  value: number;
  /** The amount as written ("$5.10"), shown with its share on the hovered slice. */
  text?: string;
}

export interface PieOptions {
  /** What is shared out ("Share of the cost by model"). The chart's accessible name. */
  label: string;
  slices: readonly PieSlice[];
}

const SERIES = ["var(--color-blue)", "var(--color-orange)", "var(--color-green)", "var(--color-purple)"];

/** The colour of the slice at `i`, for a legend: four colours, then grey for the rest. */
export const pieColor = (i: number): string => SERIES[i] ?? "var(--text-faint)";

const NS = "http://www.w3.org/2000/svg";
/** The centre and radius, in viewBox units. */
const C = 16;
/** How much bigger than the pie the hovered slice is drawn. */
const ZOOM = 1.1;
const GAP = 6;
const EDGE = 4;

/** A point on the rim, `t` turns clockwise from the top. */
const point = (t: number, r = C): [number, number] => [C + r * Math.sin(2 * Math.PI * t), C - r * Math.cos(2 * Math.PI * t)];
const at = (t: number): string => point(t).map((n) => n.toFixed(2)).join(" ");

function wedge(from: number, to: number): string {
  if (to - from > 0.9999) return `M${at(0)}A${C} ${C} 0 1 1 ${at(0.5)}A${C} ${C} 0 1 1 ${at(0)}Z`;
  return `M${C} ${C}L${at(from)}A${C} ${C} 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(to)}Z`;
}

function svg(doc: Document, cls: string): SVGSVGElement {
  const el = doc.createElementNS(NS, "svg");
  el.setAttribute("class", cls);
  el.setAttribute("viewBox", `0 0 ${C * 2} ${C * 2}`);
  return el;
}

/**
 * A small pie of each slice's share. Hovering, focusing or tapping a slice brings that one slice forward, a little
 * larger than the pie, with its name, amount and share beside it; the pie itself does not change.
 */
export function pie(parent: HTMLElement, o: PieOptions): HTMLElement {
  const doc = parent.ownerDocument;
  const el = make(parent, "span", ["hel-pie"]);
  const chart = el.appendChild(svg(doc, "hel-pie-chart"));
  chart.setAttribute("role", "group");
  chart.setAttribute("aria-label", o.label);

  // A child of the pie, so a redraw takes it along; in the top layer, so no tile or dialog clips it.
  const zoom = make(el, "span", ["hel-pie-zoom"]);
  zoom.setAttribute("popover", "manual");
  zoom.setAttribute("aria-hidden", "true");
  zoom.hidden = true;
  const onScroll = (): void => close();
  const close = (): void => {
    doc.removeEventListener("scroll", onScroll, true);
    if (zoom.hidden) return;
    zoom.hidden = true;
    zoom.hidePopover?.();
  };

  const open = (path: SVGPathElement, name: string, detail: string, color: string, low: boolean): void => {
    close();
    const one = svg(doc, "hel-pie-slice");
    one.appendChild(path.cloneNode());
    const tag = doc.createElement("span");
    tag.className = "hel-pie-label";
    tag.style.borderColor = color;
    make(tag, "strong", [], name);
    make(tag, "span", [], detail);
    zoom.replaceChildren(one, tag);
    zoom.hidden = false;
    zoom.showPopover?.();
    const r = chart.getBoundingClientRect(), win = doc.defaultView!;
    const size = r.width * ZOOM, x = r.left + r.width / 2, y = r.top + r.height / 2;
    Object.assign(zoom.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px` });
    const w = tag.offsetWidth, h = tag.offsetHeight;
    // Below the pie for a slice in the upper half and above it for a lower one, unless that leaves the window.
    const below = y + size / 2 + GAP, above = y - size / 2 - GAP - h;
    const top = low ? (above >= EDGE ? above : below) : below + h <= win.innerHeight - EDGE ? below : above;
    const left = Math.max(EDGE, Math.min(x - w / 2, win.innerWidth - w - EDGE));
    Object.assign(tag.style, { left: `${left - (x - size / 2)}px`, top: `${top - (y - size / 2)}px` });
    doc.addEventListener("scroll", onScroll, true);
  };

  const sizes = o.slices.map((s) => (Number.isFinite(s.value) && s.value > 0 ? s.value : 0));
  const total = sizes.reduce((a, v) => a + v, 0);
  let from = 0;
  o.slices.forEach((s, i) => {
    if (!sizes[i]) return;
    const to = from + sizes[i]! / total;
    const path = chart.appendChild(doc.createElementNS(NS, "path"));
    path.setAttribute("d", wedge(from, to));
    path.setAttribute("tabindex", "0");
    path.setAttribute("role", "img");
    const color = pieColor(i);
    path.style.fill = color;
    const pct = Math.round((to - from) * 100);
    const share = pct ? `${pct}%` : "<1%";
    const detail = s.text ? `${s.text} · ${share}` : share;
    path.setAttribute("aria-label", [s.label, s.text, share].filter(Boolean).join(", "));
    const low = to - from < 0.9999 && point((from + to) / 2, C / 2)[1] > C;
    const show = (): void => open(path, s.label, detail, color, low);
    path.addEventListener("pointerenter", show);
    path.addEventListener("focus", show);
    path.addEventListener("click", () => { path.focus(); show(); });
    // A finger lifting also "leaves": what was tapped stays until the focus moves.
    path.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") close(); });
    path.addEventListener("blur", close);
    path.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || zoom.hidden) return;
      e.stopPropagation();
      close();
    });
    from = to;
  });
  return el;
}
