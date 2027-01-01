// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { pie, pieColor } from "../src/pie";

const draw = (values: number[]) => {
  document.body.replaceChildren();
  return pie(document.body, { label: "Share", slices: values.map((value, i) => ({ label: `m${i}`, value, text: `$${value}` })) });
};
const paths = (el: HTMLElement) => [...el.querySelectorAll<SVGPathElement>(".hel-pie-chart path")];

describe("ui.pie", () => {
  it("draws a slice for each value with its share, and keeps each index's colour", () => {
    const el = draw([3, 0, 1]);
    expect(paths(el).map((p) => p.getAttribute("aria-label"))).toEqual(["m0, $3, 75%", "m2, $1, 25%"]);
    expect(paths(el)[1]!.style.fill).toBe(pieColor(2));
    expect(pieColor(7)).toBe("var(--text-faint)");
  });

  it("draws one slice as a whole circle", () => {
    expect(paths(draw([2]))[0]!.getAttribute("d")!.match(/A/g)).toHaveLength(2);
  });

  it("brings one slice forward on hover and focus, and puts it back", () => {
    const el = draw([3, 1]);
    const zoom = el.querySelector<HTMLElement>(".hel-pie-zoom")!;
    const [first, second] = paths(el);
    first!.dispatchEvent(new Event("pointerenter"));
    expect(zoom.hidden).toBe(false);
    expect(zoom.querySelectorAll("path")).toHaveLength(1);
    expect(zoom.textContent).toBe("m0$3 · 75%");
    second!.dispatchEvent(new Event("focus"));
    expect(zoom.textContent).toBe("m1$1 · 25%");
    second!.dispatchEvent(new Event("blur"));
    expect(zoom.hidden).toBe(true);
  });
});
