import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOOLTIP_DELAY, hideTooltip, installTooltips, tooltipContent } from "../src";

const tip = () => document.querySelector<HTMLElement>(".hel-tooltip");
const byId = (id: string) => document.getElementById(id)!;
const over = (el: Element, from: Element | null = null) => el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: from }));
const out = (el: Element, to: Element | null = document.body) => el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: to }));
const html = (s: string) => (document.body.innerHTML = s);
/** jsdom has no layout: says by hand that `el`'s text does not fit. */
const cut = (el: Element) => {
  Object.defineProperty(el, "scrollWidth", { value: 300 });
  Object.defineProperty(el, "clientWidth", { value: 100 });
};
const ELLIPSIS = "overflow: hidden; text-overflow: ellipsis; white-space: nowrap";

let stop: () => void = () => {};
let clock = Date.now() + 120_000;
beforeEach(() => vi.useFakeTimers({ now: (clock += 60_000) }));
afterEach(() => {
  stop();
  hideTooltip(document);
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("tooltipContent", () => {
  const row = `<div id="row"><span>SAMPLENOTE-8</span><span id="title" style="${ELLIPSIS}">Rain column in the calendar</span></div>`;
  const label = "SAMPLENOTE-8 Rain column in the calendar";

  it("says nothing when the row already shows the ID and the title", () => {
    html(row);
    expect(tooltipContent(byId("row"), label)).toBeNull();
  });
  it("gives the cut text in full, under the cut part, when the row is cut", () => {
    html(row);
    cut(byId("title"));
    expect(tooltipContent(byId("row"), label)).toEqual({ at: byId("title"), text: "Rain column in the calendar" });
  });
  it("shows a label with a word that is not on screen", () => {
    html(`<span id="m">2 / 5</span>`);
    expect(tooltipContent(byId("m"), "2 of 5 tasks done")).toEqual({ at: byId("m"), text: "2 of 5 tasks done" });
  });
  it("always shows an icon button's label", () => {
    html(`<button id="b"><svg><title>Refresh</title></svg></button>`);
    expect(tooltipContent(byId("b"), "Refresh")?.text).toBe("Refresh");
  });
  it("does not count hidden text, and counts a word split by a highlight", () => {
    html(`<div id="a"><span style="display: none">Due Friday</span></div><div id="b"><mark>Rai</mark>n</div>`);
    expect(tooltipContent(byId("a"), "Due Friday")?.text).toBe("Due Friday");
    expect(tooltipContent(byId("b"), "Rain")).toBeNull();
  });
  it("keeps the label when text is clipped with no ellipsis", () => {
    html(`<div id="c" style="overflow: hidden">Due Friday</div>`);
    cut(byId("c"));
    expect(tooltipContent(byId("c"), "Due Friday")?.text).toBe("Due Friday");
  });
});

describe("installTooltips: titles around the pointer", () => {
  const nested = `<div id="row" title="Asked Dec 27"><button id="b" title="Forget"></button></div>`;
  const titles = () => [byId("row").getAttribute("title"), byId("b").getAttribute("title")];

  it("holds every title until the pointer leaves, through a click and a key press", () => {
    stop = installTooltips(document);
    html(nested);
    over(byId("b"));
    expect(titles()).toEqual([null, null]);
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()?.textContent).toBe("Forget");
    byId("b").dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(tip()).toBeNull();
    expect(titles()).toEqual([null, null]);
    over(byId("b"));
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()).toBeNull();
    out(byId("b"));
    expect(titles()).toEqual(["Asked Dec 27", "Forget"]);
  });
  it("keeps the row's title held while the pointer moves off the button onto the row", () => {
    stop = installTooltips(document);
    html(nested);
    over(byId("b"));
    out(byId("b"), byId("row"));
    expect(titles()).toEqual([null, "Forget"]);
  });
  it("does not overwrite a title changed meanwhile", () => {
    stop = installTooltips(document);
    html(nested);
    over(byId("b"));
    byId("b").setAttribute("title", "Forgotten");
    out(byId("b"));
    expect(titles()).toEqual(["Asked Dec 27", "Forgotten"]);
  });
  it("shows nothing for a title the element already shows", () => {
    stop = installTooltips(document);
    html(`<span id="s" title="Sample notes">Sample notes</span>`);
    over(byId("s"));
    vi.advanceTimersByTime(TOOLTIP_DELAY);
    expect(tip()).toBeNull();
  });
});
