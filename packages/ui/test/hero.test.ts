import { describe, expect, it, vi } from "vitest";
import { hero } from "../src";
import { designSystemCss } from "./ds-css";

const host = () => document.body.appendChild(document.createElement("div"));

describe("hero", () => {
  it("draws a title, a lead and the actions in order, the first primary", () => {
    const go = vi.fn();
    const h = hero(host(), { title: "Plan your garden", lead: "Beds and seeds.", actions: [{ text: "Get started", variant: "primary", onClick: go }, { text: "Pricing" }] });
    expect(h.el.tagName).toBe("SECTION");
    expect(h.el.classList.contains("hel-hero")).toBe(true);
    expect([...h.el.children].map((c) => c.className)).toEqual(["hel-hero-title", "hel-hero-lead", "hel-hero-actions"]);
    expect(h.el.querySelector("h1")!.textContent).toBe("Plan your garden");
    expect(h.buttons.map((b) => b.el.textContent)).toEqual(["Get started", "Pricing"]);
    expect(h.buttons[0].el.classList.contains("mod-cta")).toBe(true);
    h.buttons[0].el.click();
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("leaves out an empty lead, and sets title and lead later", () => {
    const h = hero(host(), { title: "A" });
    expect(h.el.querySelector(".hel-hero-lead")).toBeNull();
    expect(h.actions.children.length).toBe(0);
    h.setTitle("B");
    h.setLead("Under it");
    expect(h.el.querySelector(".hel-hero-title")!.nextElementSibling!.textContent).toBe("Under it");
    expect(h.el.querySelector("h1")!.textContent).toBe("B");
    h.setLead("");
    expect(h.el.querySelector(".hel-hero-lead")).toBeNull();
  });

  it("is styled by theme variables only, and stacks its actions in a narrow pane", () => {
    const css = designSystemCss();
    const rules = css.slice(css.indexOf(".hel-hero {"), css.lastIndexOf(".hel-hero-actions > .hel-button"));
    expect(rules).toMatch(/container:\s*hel-hero \/ inline-size/);
    expect(css).toMatch(/@container hel-hero \(max-width: 480px\)[\s\S]*?\.hel-hero-actions \{ display: grid;/);
    expect(rules).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
});
