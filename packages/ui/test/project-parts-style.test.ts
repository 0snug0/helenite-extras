import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { designSystemCss } from "./ds-css";

const css = designSystemCss();

describe("the project parts' styles", () => {
  it("the filter stays on one line and cuts a long name", () => {
    expect(css).toMatch(/\.hel-project-filter \{[^}]*min-width: 0;[^}]*max-width: 16em;/);
    expect(css).toMatch(/\.hel-project-filter > \.hel-button-text \{[^}]*text-overflow: ellipsis; white-space: nowrap;/);
  });

  it("the only-here icon shows on hover and focus, always when set, and always in a narrow row", () => {
    expect(css).toContain(".hel-only-here { opacity: 0; }");
    expect(css).toContain(".setting-item:hover > .setting-item-control > .hel-only-here {");
    expect(css).toContain(".hel-only-here:is(:hover, :focus-visible, .is-active) { opacity: 1; }");
    expect(css).toMatch(/@container \(max-width: 440px\) \{ \.setting-item-control > \.hel-only-here \{ opacity: var\(--icon-opacity\); \} \}/);
  });

  it("STYLING.md names their classes", () => {
    const doc = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
    for (const c of ["hel-project-filter", "hel-project-filter-icon", "hel-project-filter-chevron", "hel-only-here", "hel-only-here-line"]) expect(doc).toContain(`\`${c}\``);
  });
});
