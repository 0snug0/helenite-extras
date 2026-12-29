// What a hover label adds to what is already on screen. Both tooltips ask this before showing one: Helenite's
// (packages/obsidian-api) and ui.tooltip (./tooltip). A label whose words can all be read in its element says
// nothing new; when some of that text is cut short, the tip is the cut text instead, under the cut part.

export interface TooltipContent {
  /** Where the tip goes: the labelled element, or the part of it that is cut. */
  at: Element;
  text: string;
}

/** How many elements above the labelled one are checked for cutting it off. */
const OUTER_DEPTH = 3;
/** Elements whose text is not on screen as it stands. */
const UNREAD = /^(SCRIPT|STYLE|TITLE|SELECT|TEXTAREA|TEMPLATE|NOSCRIPT)$/i;

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const oneLine = (el: Element): string => ((el as HTMLElement).innerText || el.textContent || "").replace(/\s+/g, " ").trim();

function styleOf(el: Element): CSSStyleDeclaration | undefined {
  return el.ownerDocument.defaultView?.getComputedStyle(el);
}

function isHidden(el: Element, style: CSSStyleDeclaration): boolean {
  if (el.hasAttribute("hidden") || style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return true;
  // Text for screen readers only: a 1px box, or one clipped away.
  return style.position === "absolute" && (style.width === "1px" || style.clipPath === "inset(50%)");
}

/** "ellipsis": its text ends in an ellipsis or a line clamp. "clipped": cut off with nothing to show it. */
function cutKind(el: Element, style: CSSStyleDeclaration): "ellipsis" | "clipped" | null {
  const wide = el.scrollWidth > el.clientWidth + 1;
  const tall = el.scrollHeight > el.clientHeight + 1;
  const clamp = style.getPropertyValue("-webkit-line-clamp");
  if ((clamp && clamp !== "none" && tall) || (style.textOverflow === "ellipsis" && wide)) return "ellipsis";
  const clips = (v: string) => v === "hidden" || v === "clip";
  return (wide && clips(style.overflowX || style.overflow)) || (tall && clips(style.overflowY || style.overflow)) ? "clipped" : null;
}

interface Read {
  parts: string[];
  cuts: Element[];
  clipped: boolean;
}

/** Gathers the text of `el` that is drawn, and which parts of it are cut. */
function read(el: Element, into: Read, insideCut: boolean): void {
  const style = styleOf(el);
  if (UNREAD.test(el.tagName) || !style || isHidden(el, style)) return;
  const kind = cutKind(el, style);
  if (kind === "ellipsis" && !insideCut && oneLine(el)) into.cuts.push(el);
  else if (kind === "clipped" && oneLine(el)) into.clipped = true;
  for (const node of el.childNodes) {
    if (node.nodeType === 3) into.parts.push(node.nodeValue ?? "");
    else if (node.nodeType === 1) read(node as Element, into, insideCut || kind === "ellipsis");
  }
}

/** The element just above `el` that cuts it off with an ellipsis, if any. */
function cutAbove(el: Element): Element | null {
  let up = el.parentElement;
  for (let depth = 0; up && depth < OUTER_DEPTH && up !== el.ownerDocument.body; depth++, up = up.parentElement) {
    const style = styleOf(up);
    if (style && cutKind(up, style) === "ellipsis") return up;
  }
  return null;
}

/**
 * What to show when `el`'s label is `label`: the label when it has a word that cannot be read in `el` (an icon-only
 * button always does), the full text of what is cut short when it only repeats, else nothing.
 */
export function tooltipContent(el: Element, label: string): TooltipContent | null {
  if (!label.trim()) return null;
  const asked = words(label);
  const full = { at: el, text: label };
  if (!asked.length) return full;
  const found: Read = { parts: [], cuts: [], clipped: false };
  read(el, found, false);
  // Joined both ways: words in two elements stay two, and a word split by a highlight stays one.
  const have = new Set([...words(found.parts.join(" ")), ...words(found.parts.join(""))]);
  if (!asked.every((w) => have.has(w))) return full;
  if (found.cuts.length) return { at: found.cuts[0], text: found.cuts.map(oneLine).join("\n") };
  const outer = cutAbove(el);
  if (outer) return { at: outer, text: oneLine(outer) };
  return found.clipped ? full : null;
}
