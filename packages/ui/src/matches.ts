import { make } from "./states";

/** Writes `text` into `el`, the matched parts in the suggestion lists' `suggestion-highlight`. */
export function drawMatches(el: HTMLElement, text: string, matches: [number, number][]): void {
  let at = 0;
  for (const [from, to] of matches) {
    const start = Math.max(from, at);
    const end = Math.min(to, text.length);
    if (end <= start) continue;
    el.append(text.slice(at, start));
    make(el, "span", ["suggestion-highlight"], text.slice(start, end));
    at = end;
  }
  el.append(text.slice(at));
}
