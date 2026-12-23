import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { designSystemCss } from "./ds-css";

const css = designSystemCss();
const styling = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
/** The declarations of the rule with exactly this selector. */
const rule = (selector: string): string => css.split("\n").find((l) => l.startsWith(`${selector} {`))?.slice(selector.length) ?? "";

describe("a list row's sub of several lines", () => {
  it("is clamped to the asked lines and muted", () => {
    const sub = rule(".hel-list-row.has-sub-lines > .hel-list-row-sub");
    for (const d of ["display: -webkit-box;", "-webkit-line-clamp: var(--hel-list-row-sub-lines);", "white-space: normal;", "color: var(--text-muted);"]) expect(sub).toContain(d);
  });

  it("stands the picture or icon at the top, and the buttons beside the first line", () => {
    expect(rule(".hel-list-row.has-sub-lines > .hel-list-row-picture, .hel-list-row.has-sub-lines > .hel-list-row-icon")).toContain("align-self: start;");
    // .has-sub too: it must outrank the two-line row's centred, pulled-in buttons
    expect(rule(".hel-list-row.has-sub.has-sub-lines > .hel-list-row-actions")).toContain("align-self: start; margin-block: 0;");
  });

  it("always keeps room for the buttons, so the text never rewraps on hover", () => {
    expect(rule(".hel-list-row.has-sub-lines:has(> .hel-list-row-actions) > .hel-list-row-sub")).toContain("margin-inline-end: calc(var(--hel-list-row-action-count, 0) *");
  });

  it("STYLING.md names the class and the variable", () => {
    expect(styling).toContain("| `has-sub-lines` |");
    expect(styling).toContain("--hel-list-row-sub-lines");
  });
});
