import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../../base-theme/css/06-design-system.css"), "utf8");

describe("responsive styles", () => {
  it("makes hel-responsive a named size container that fills its parent", () => {
    expect(css).toMatch(/\.hel-responsive \{[^}]*container: hel-responsive \/ inline-size/);
    expect(css).toMatch(/\.hel-responsive \{[^}]*min-width: 0/);
  });

  it("wraps hel-column-grid by their narrowest width, never wider than the pane", () => {
    expect(css).toMatch(/\.hel-column-grid \{[^}]*repeat\(auto-fit, minmax\(min\(100%, var\(--hel-column-min, 240px\)\), 1fr\)\)/);
  });

  it("lets a board drawn inside it fill a board page", () => {
    expect(css).toMatch(/\.hel-board-page > \.hel-responsive:has\(> \.hel-board\) \{[^}]*flex: 1 1 0; min-height: 0/);
  });

  it("STYLING.md and the part reference name them", () => {
    const styling = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
    const reference = readFileSync(resolve(__dirname, "../../../docs/design-system/README.md"), "utf8");
    for (const name of ["`hel-responsive`", "`hel-column-grid`"]) expect(styling).toContain(`| ${name} |`);
    expect(reference).toContain("### ui.responsive, ui.watchFormat, ui.columnGrid");
  });
});
