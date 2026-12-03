import { readFileSync } from "node:fs";
import { designSystemCss } from "./ds-css";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = designSystemCss();
const styling = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
const rules = css.split("\n").filter((l) => /^\.hel-(card|cards)\b/.test(l) && !/is-attention|is-sticky|is-pulse/.test(l));

describe("Finesse card styling", () => {
  it("a card is a ring with the card radius, and a transparent border so tones and attention can still colour it", () => {
    const card = rules.find((l) => l.startsWith(".hel-card {"))!;
    expect(card).toContain("box-shadow: var(--hel-ring-card)");
    expect(card).toContain("border-radius: var(--hel-card-radius)");
    expect(card).toContain("border: 1px solid transparent");
  });

  it("has a footer slot hidden while empty, and the grid raises the ring on hover and focus", () => {
    expect(css).toContain(".hel-card-footer:empty { display: none; }");
    expect(css).toContain(".hel-cards > .hel-card:hover { box-shadow: var(--hel-ring-hover)");
    expect(css).toContain(".hel-cards > .hel-card:has(.hel-card-main:focus-visible) { box-shadow: var(--hel-ring-focus); }");
  });

  it("card rules use tokens only, so light and dark follow the theme", () => {
    expect(rules.length).toBeGreaterThan(5);
    expect(rules.join("\n")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });

  it("a prose card spaces its blocks evenly, drops their own margins and draws inline code as chips", () => {
    const prose = css.split("\n").filter((l) => l.startsWith(".hel-card.is-prose"));
    const body = prose.find((l) => l.startsWith(".hel-card.is-prose > .hel-card-body {"))!;
    expect(body).toContain("gap: var(--size-4-3)");
    expect(body).toContain("line-height: var(--line-height-normal)");
    expect(css).toContain(".hel-card.is-prose > .hel-card-body > * { margin-block: 0; }");
    expect(prose.find((l) => l.includes(":not(pre) > code"))).toContain("background: var(--code-background)");
    expect(prose.join("\n")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });

  it("a footer is one row: a toolbar fills it without its margin, and hel-toolbar-end sits at the far end", () => {
    expect(css).toContain(".hel-card-footer > .hel-toolbar { flex: 1 1 auto; margin-bottom: 0; }");
    expect(css).toContain(".hel-card-footer > .hel-toolbar-end { margin-inline-start: auto; }");
  });

  it("STYLING.md has a row for the card parts", () => {
    for (const name of ["`hel-card`", "`hel-card-head`", "`hel-card-body`", "`hel-card-footer`", "`hel-cards`"]) expect(styling).toContain(`| ${name} |`);
  });
});
