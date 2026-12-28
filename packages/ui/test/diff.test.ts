import { afterEach, describe, expect, it } from "vitest";
import { diff, type DiffLine, type DiffPlace } from "../src";
import { designSystemCss } from "./ds-css";

const host = () => document.body.appendChild(document.createElement("div"));
const rules = designSystemCss().replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => l.includes("hel-diff")).join("\n");

afterEach(() => {
  document.body.innerHTML = "";
});

describe("diff", () => {
  it("marks lines with a sign and a name as well as a class, and draws text as text", () => {
    const el = diff(host(), [{ kind: "same", text: "a" }, { kind: "removed", text: "<b>  x" }, { kind: "added", text: "" }]);
    const rows = [...el.querySelectorAll(".hel-diff-line")];
    expect(rows.map((r) => r.className)).toEqual(["hel-diff-line is-same", "hel-diff-line is-removed", "hel-diff-line is-added"]);
    expect(rows.map((r) => r.querySelector(".hel-diff-sign")!.textContent)).toEqual(["", "−", "+"]);
    expect(rows.map((r) => r.querySelector(".hel-diff-sign")!.getAttribute("aria-label"))).toEqual([null, "Removed", "Added"]);
    expect(rows[1].querySelector(".hel-diff-text")!.textContent).toBe("<b>  x");
    expect(rows[1].querySelector(".hel-diff-text")!.children.length).toBe(0);
  });

  it("is a named list and says how many lines a gap leaves out", () => {
    const el = diff(host(), [{ kind: "gap", count: 1 }, { kind: "added", text: "x" }, { kind: "gap", count: 1200 }], { label: "Lines of 14:20" });
    expect(el.querySelector('[role="list"]')!.getAttribute("aria-label")).toBe("Lines of 14:20");
    expect([...el.querySelectorAll(".hel-diff-gap")].map((g) => g.textContent)).toEqual(["1 line not changed", "1,200 lines not changed"]);
  });

  it("draws a long change in parts, moving the focus to the first new line", () => {
    const all: DiffLine[] = Array.from({ length: 25 }, (_, i) => ({ kind: "added", text: `line ${i}` }));
    const el = diff(host(), all, { limit: 10 });
    const count = () => el.querySelectorAll(".hel-diff-line").length;
    const more = () => el.querySelector<HTMLButtonElement>(".hel-diff-more");
    expect([count(), more()!.textContent]).toEqual([10, "Show 10 more lines"]);
    more()!.click();
    expect([count(), more()!.textContent]).toEqual([20, "Show 5 more lines"]);
    expect(document.activeElement!.textContent).toBe("+line 10");
    more()!.click();
    expect([count(), more()]).toEqual([25, null]);
  });

  it("without a line action it draws no button and no place under a line", () => {
    const el = diff(host(), [{ kind: "added", text: "a" }]);
    expect(el.querySelector(".hel-diff-lines")!.innerHTML).toBe('<div class="hel-diff-line is-added" role="listitem"><span class="hel-diff-sign" role="img" aria-label="Added">+</span><span class="hel-diff-text">a</span></div>');
  });

  it("puts a named button on each line but not on a gap, and gives the caller the place under it", () => {
    const got: DiffPlace[] = [];
    const el = diff(host(), [{ kind: "gap", count: 2 }, { kind: "added", text: "a" }, { kind: "same", text: "b" }], { lineAction: { icon: "plus", label: "Comment", onClick: (at) => got.push(at) } });
    const buttons = [...el.querySelectorAll<HTMLButtonElement>(".hel-diff-action")];
    expect(buttons.map((b) => [b.getAttribute("aria-label"), b.parentElement!.className])).toEqual([["Comment", "hel-diff-line is-added"], ["Comment", "hel-diff-line is-same"]]);
    buttons[0].click();
    expect([got[0].index, got[0].line.text, got[0].action === buttons[0]]).toEqual([1, "a", true]);
    expect(el.querySelector(".hel-diff-under")).toBeNull();
    const under = got[0].under();
    expect([got[0].under() === under, under.previousElementSibling === buttons[0].parentElement]).toEqual([true, true]);
    got[0].setPicked(true);
    expect(buttons[0].parentElement!.classList.contains("is-picked")).toBe(true);
    got[0].setPicked(false);
    expect(buttons[0].parentElement!.classList.contains("is-picked")).toBe(false);
    expect(rules).toContain(".hel-diff-under:empty { display: none; }");
  });

  it("tells of each line as it is drawn, also of those that come later", () => {
    const seen: number[] = [];
    const all: DiffLine[] = Array.from({ length: 5 }, (_, i) => ({ kind: "added", text: `${i}` }));
    const el = diff(host(), all, { limit: 3, onLine: (at) => (seen.push(at.index), at.under().append(at.line.text)) });
    expect(seen).toEqual([0, 1, 2]);
    el.querySelector<HTMLButtonElement>(".hel-diff-more")!.click();
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    expect([...el.querySelectorAll(".hel-diff-under")].map((u) => u.textContent)).toEqual(["0", "1", "2", "3", "4"]);
  });

  it("the rules use tokens only, wrap long lines, and leave the sign out of a selection", () => {
    expect(rules).toContain("overflow-wrap: anywhere");
    expect(rules).toContain("white-space: pre-wrap");
    expect(rules).toMatch(/\.hel-diff-sign \{[^}]*user-select: none/);
    expect(rules).toContain("var(--color-green-rgb)");
    expect(rules).toContain("var(--color-red-rgb)");
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|\d(px|rem)\b/i);
  });
});
