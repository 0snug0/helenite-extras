import { describe, expect, it } from "vitest";
import { designSystemCss } from "./ds-css";

const css = designSystemCss();
const rule = (selector: string): string => css.split("\n").find((l) => l.startsWith(`${selector} {`))?.slice(selector.length) ?? "";

describe("a list row's picture", () => {
  it("is a square that never shrinks, cropped from the top", () => {
    for (const d of ["flex: none;", "width: var(--size-4-9);", "height: var(--size-4-9);", "border-radius: var(--radius-s);", "overflow: hidden;"]) expect(rule(".hel-list-row-picture")).toContain(d);
    expect(rule(".hel-list-row-picture > img")).toContain("object-fit: cover; object-position: top;");
  });

  it("stands beside every line of a two-line row", () => {
    expect(rule(".hel-list-row:is(.has-sub, .has-chips) > .hel-list-row-picture")).toContain("grid-column: 1; grid-row: 1 / span 2;");
    expect(rule(".hel-list-row.has-sub.has-chips > .hel-list-row-picture")).toContain("grid-row: 1 / span 3;");
  });
});
