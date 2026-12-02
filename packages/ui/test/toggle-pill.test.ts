import { afterEach, describe, expect, it, vi } from "vitest";
import { toggle } from "../src";
import { designSystemCss } from "./ds-css";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("toggle as a checkbox pill", () => {
  it("is a checkbox with a check box and its label, marked checked when on", () => {
    const onChange = vi.fn();
    const t = toggle(document.body, { label: "Worktree", value: false, pill: true, onChange });
    const input = t.el.querySelector("input")!;
    expect(t.el.classList.contains("is-pill")).toBe(true);
    expect(input.getAttribute("role")).toBeNull();
    expect(t.el.querySelector(".checkbox-container")).toBeNull();
    expect(t.el.querySelector(".hel-toggle-check")).not.toBeNull();
    expect(t.el.textContent).toBe("Worktree");
    input.click();
    expect(onChange).toHaveBeenCalledWith(true);
    expect(t.el.classList.contains("is-checked")).toBe(true);
    t.setValue(false);
    expect(t.el.classList.contains("is-checked")).toBe(false);
    t.setDisabled(true);
    expect(input.disabled).toBe(true);
  });

  it("keeps the switch by default, and the pill's look is in the stylesheet", () => {
    const t = toggle(document.body, { label: "On", value: true });
    expect(t.el.querySelector(".checkbox-container input[role=switch]")).not.toBeNull();
    expect(designSystemCss()).toContain(".hel-toggle.is-pill {");
  });
});
