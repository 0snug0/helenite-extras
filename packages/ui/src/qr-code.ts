import { qrEncode } from "./qr-encode";
import { make } from "./states";

export interface QrCodeOptions {
  /** What a phone reads from it, usually an address. At most 2,331 bytes; a longer text throws a RangeError. */
  text: string;
  /** What it opens ("Open Window Moisture on your phone"): what a screen reader says in place of the picture. */
  label: string;
  /** Its width and height in px, the white edge included. Default 176. It shrinks in a narrower place. */
  size?: number;
}

const SVG = "http://www.w3.org/2000/svg";
/** The empty edge a reader needs around the code, in modules. */
const QUIET = 4;
const SIZE = 176;

/** A QR code, drawn here with no network. Dark on white in every theme, or a phone may not read it. */
export function qrCode(parent: HTMLElement, o: QrCodeOptions): HTMLElement {
  const rows = qrEncode(o.text);
  const el = make(parent, "div", ["hel-qr-code"]);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", o.label);
  const across = rows.length + QUIET * 2;
  const size = String(o.size && Number.isFinite(o.size) && o.size > 0 ? o.size : SIZE);
  const draw = (into: Element, tag: string, attrs: Record<string, string>): Element => {
    const made = parent.ownerDocument.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attrs)) made.setAttribute(name, value);
    return into.appendChild(made);
  };
  const svg = draw(el, "svg", { viewBox: `0 0 ${across} ${across}`, width: size, height: size, "aria-hidden": "true", "shape-rendering": "crispEdges" });
  // The stylesheet colours both from tokens. The attributes count where it is not loaded, so that it still scans there.
  draw(svg, "rect", { class: "hel-qr-code-light", width: "100%", height: "100%", fill: "white" });
  let d = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      const from = x;
      while (row[x + 1]) x++;
      d += `M${from + QUIET} ${y + QUIET}h${x + 1 - from}v1h-${x + 1 - from}z`;
    }
  });
  draw(svg, "path", { class: "hel-qr-code-dark", d, fill: "black" });
  return el;
}
