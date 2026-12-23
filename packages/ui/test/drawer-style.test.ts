import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (f: string): string => readFileSync(resolve(__dirname, "../..", f), "utf8");
/** The lines that style the drawer, without comments. */
const rules = (css: string): string[] => css.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => l.includes("hel-drawer"));

const theme = read("base-theme/css/06h-design-system-drawer.css");

describe("drawer styles", () => {
  it("are the same in the base theme and in ui-kit.css, which apps bundle", () => {
    expect(rules(theme).length).toBeGreaterThan(10);
    expect(rules(read("ui-kit/src/ui-kit.css"))).toEqual(rules(theme));
  });

  it("full height at the right, header still, body scrolls, title wraps, empty header not drawn", () => {
    expect(theme).toMatch(/\.hel-drawer \{[^}]*position: fixed; inset: 0 0 0 auto;[^}]*width: var\(--hel-drawer-width, 400px\)/);
    expect(theme).toMatch(/\[data-layout="cover"\] \{ width: 100%/);
    expect(theme).toMatch(/\.hel-drawer-head \{ flex: none/);
    expect(theme).toMatch(/\.hel-drawer-head > :first-child \{[^}]*overflow-wrap: anywhere/);
    expect(theme).toMatch(/\.hel-drawer-head:not\(:has\(> :not\(\[hidden\]\)\)\) \{ display: none; \}/);
    expect(theme).toMatch(/\.hel-drawer-body \{ flex: 1; min-height: 0; overflow: auto/);
  });

  it("the resize handle is a col-resize edge, accented on hover, focus and drag", () => {
    expect(theme).toMatch(/\.hel-drawer-resize \{[^}]*inset: 0 auto 0 0;[^}]*cursor: col-resize/);
    expect(theme).toMatch(/:is\(:hover, :focus-visible, \.is-dragging\) \{[^}]*var\(--interactive-accent\)/);
  });

  it("slides only while opening, and not with reduced motion", () => {
    expect(theme.match(/animation:/g)).toHaveLength(2);
    expect(theme).toMatch(/\.hel-drawer\.is-opening \{ animation: hel-drawer-in/);
    expect(theme).toMatch(/prefers-reduced-motion: reduce\) \{ \.hel-drawer\.is-opening \{ animation: none; \} \}/);
  });
});
