import { afterEach, describe, expect, it, vi } from "vitest";
import { breadcrumbs } from "../src";
import { designSystemCss } from "./ds-css";

const host = () => document.body.appendChild(document.createElement("div"));
const ITEMS = [
  { id: "agents", text: "Agents" },
  { id: "sessions", text: "Sessions" },
  { id: "reusable", text: "Reusable agents and the harness" },
];
const steps = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(".hel-breadcrumbs-item")];

afterEach(() => {
  document.body.innerHTML = "";
});

describe("breadcrumbs", () => {
  it("is a named nav with an ordered list, a step per item and a chevron between steps", () => {
    const b = breadcrumbs(host(), { items: ITEMS, onSelect: () => {} });
    expect(b.el.tagName).toBe("NAV");
    expect(b.el.getAttribute("aria-label")).toBe("Breadcrumbs");
    expect(b.el.firstElementChild!.tagName).toBe("OL");
    expect(steps(b.el).map((s) => s.querySelector(".hel-breadcrumbs-text")!.textContent)).toEqual(ITEMS.map((i) => i.text));
    const seps = [...b.el.querySelectorAll(".hel-breadcrumbs-sep")];
    expect(seps).toHaveLength(2);
    expect(seps.every((s) => s.getAttribute("aria-hidden") === "true")).toBe(true);
    expect(steps(b.el)[0].querySelector(".hel-breadcrumbs-sep")).toBeNull();
    expect(breadcrumbs(host(), { items: ITEMS, label: "You are here" }).el.getAttribute("aria-label")).toBe("You are here");
  });

  it("makes the last step the current page: marked, and not a button", () => {
    const b = breadcrumbs(host(), { items: ITEMS, onSelect: () => {} });
    const last = steps(b.el)[2];
    expect(last.classList.contains("is-current")).toBe(true);
    expect(last.querySelector("button")).toBeNull();
    expect(last.querySelector("[aria-current]")!.getAttribute("aria-current")).toBe("page");
    expect(b.el.querySelectorAll("[aria-current]")).toHaveLength(1);
  });

  it("calls onSelect with the id of an earlier step, which is a button the keyboard reaches", () => {
    const onSelect = vi.fn();
    const b = breadcrumbs(host(), { items: ITEMS, onSelect });
    const links = [...b.el.querySelectorAll<HTMLButtonElement>("button.hel-breadcrumbs-link")];
    expect(links).toHaveLength(2);
    expect(links.every((l) => l.getAttribute("type") === "button" && l.tabIndex === 0)).toBe(true);
    links[1].focus();
    expect(document.activeElement).toBe(links[1]);
    links[1].click(); // Enter and Space are the button's own click
    expect(onSelect).toHaveBeenCalledWith("sessions");
    b.el.querySelector<HTMLElement>(".hel-breadcrumbs-current")!.click();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("draws earlier steps as plain text when nothing listens", () => {
    const b = breadcrumbs(host(), { items: ITEMS });
    expect(b.el.querySelector("button")).toBeNull();
    expect(b.el.querySelectorAll(".hel-breadcrumbs-step")).toHaveLength(2);
  });

  it("carries each step's whole text as its title", () => {
    const b = breadcrumbs(host(), { items: ITEMS, onSelect: () => {} });
    expect([...b.el.querySelectorAll("[title]")].map((e) => e.getAttribute("title"))).toEqual(ITEMS.map((i) => i.text));
  });

  it("draws a new trail, one step alone is the current page, and an empty trail takes no room", () => {
    const b = breadcrumbs(host(), { items: ITEMS, onSelect: () => {} });
    b.setItems([ITEMS[0]]);
    expect(steps(b.el)).toHaveLength(1);
    expect(b.el.querySelector("button")).toBeNull();
    expect(b.el.querySelector("[aria-current]")!.textContent).toBe("Agents");
    expect(b.el.hidden).toBe(false);
    b.setItems([]);
    expect(b.el.hidden).toBe(true);
    expect(steps(b.el)).toHaveLength(0);
  });

  it("marks a keep step, earlier or last, which never shrinks", () => {
    const items = [{ ...ITEMS[0], keep: true }, ITEMS[1], { ...ITEMS[2], keep: true }];
    const b = breadcrumbs(host(), { items, onSelect: () => {} });
    expect(steps(b.el).map((s) => s.classList.contains("is-keep"))).toEqual([true, false, true]);
    b.setItems(ITEMS);
    expect(b.el.querySelector(".is-keep")).toBeNull();
    // after the is-current rule, so it wins on a last step too
    expect(designSystemCss()).toMatch(/is-current \{ flex-shrink: 1; \}[^\n]*\n\.hel-breadcrumbs-item\.is-keep \{ flex-shrink: 0; \}/);
  });

  it("is styled with tokens only, stays on one line and shrinks the earlier steps first", () => {
    const css = designSystemCss();
    const rules = css.split("\n").filter((l) => /^\.hel-breadcrumbs/.test(l));
    expect(rules.length).toBeGreaterThan(8);
    for (const r of rules) expect(r).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(css).toMatch(/\.hel-breadcrumbs-list \{[^}]*white-space: nowrap/);
    expect(css).toMatch(/\.hel-breadcrumbs-item \{[^}]*flex: 0 1000000000 auto/);
    expect(css).toContain(".hel-breadcrumbs-item.is-current { flex-shrink: 1; }");
    expect(css).toMatch(/\.hel-breadcrumbs-text \{[^}]*text-overflow: ellipsis/);
  });
});
