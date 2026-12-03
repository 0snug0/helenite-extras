import { readFileSync } from "node:fs";
import { designSystemCss } from "./ds-css";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { codeBlock } from "../src";

const css = designSystemCss();
const styling = readFileSync(resolve(__dirname, "../../../docs/design-system/STYLING.md"), "utf8");
const rules = css.split("\n").filter((l) => l.startsWith("pre.hel-code-block")).join("\n");

const host = () => document.body.appendChild(document.createElement("div"));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("code block", () => {
  it("draws the code in a pre, as text and exactly as written", () => {
    const code = "const a = '<b>';\n\treturn   a;";
    const el = codeBlock(host(), code);
    expect(el.tagName).toBe("PRE");
    expect(el.className).toBe("hel-code-block");
    expect(el.textContent).toBe(code);
    expect(el.children.length).toBe(0);
  });

  it("is a named group a keyboard can reach, so a long line can be scrolled without a pointer", () => {
    const a = codeBlock(host(), "x");
    expect(a.tabIndex).toBe(0);
    expect(a.getAttribute("role")).toBe("group");
    expect(a.getAttribute("aria-label")).toBe("Code");
    expect(codeBlock(host(), "x", { label: "Buttons code" }).getAttribute("aria-label")).toBe("Buttons code");
  });

  it("the stylesheet keeps lines whole, scrolls them, lets them be selected and uses the monospace font", () => {
    for (const decl of ["white-space: pre;", "overflow: auto;", "user-select: text;", "font-family: var(--font-monospace);"]) expect(rules).toContain(decl);
    expect(rules).toContain("pre.hel-code-block:focus-visible { outline: none; box-shadow: var(--hel-ring-focus); }");
  });

  it("the rules use tokens only, so light and dark follow the theme", () => {
    expect(rules.length).toBeGreaterThan(0);
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
  });

  it("STYLING.md has a row for the class", () => {
    expect(styling).toContain("| `hel-code-block` |");
  });

  it("with a title and onCopy, frames the code under a head whose Copy button copies what is shown", () => {
    const copied: string[] = [];
    const el = codeBlock(host(), "npm test", { label: "Command", title: "Shell", onCopy: (t) => copied.push(t) });
    const frame = el.parentElement!;
    expect(frame.className).toBe("hel-code-frame");
    const head = frame.querySelector(".hel-code-head")!;
    expect(frame.firstElementChild).toBe(head);
    expect(head.querySelector(".hel-code-title")!.textContent).toBe("Shell");
    const copy = head.querySelector<HTMLButtonElement>("button.hel-code-copy")!;
    expect(copy.getAttribute("aria-label")).toBe("Copy command");
    el.textContent = "npm run build";
    copy.click();
    expect(copied).toEqual(["npm run build"]);
  });

  it("without a title or onCopy, draws no frame and no button", () => {
    const parent = host();
    codeBlock(parent, "x");
    expect(parent.querySelector(".hel-code-frame, button")).toBeNull();
    const titled = codeBlock(host(), "x", { title: "TypeScript" });
    expect(titled.parentElement!.querySelector("button")).toBeNull();
  });

  it("the frame carries the fill and ring, the pre inside sits flush, and both use tokens only", () => {
    const frame = css.split("\n").filter((l) => l.startsWith(".hel-code-") || l.startsWith(".hel-code-frame >")).join("\n");
    expect(frame).toContain(".hel-code-frame { ");
    expect(frame).toContain("box-shadow: var(--hel-ring)");
    expect(frame).toContain(".hel-code-frame > pre.hel-code-block { margin: 0; border-radius: 0; background: none; box-shadow: none; }");
    expect(frame).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
    for (const name of ["`hel-code-frame`", "`hel-code-head`", "`hel-code-title`", "`hel-code-copy`"]) expect(styling).toContain(`| ${name} |`);
  });
});
