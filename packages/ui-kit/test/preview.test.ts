import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { choiceList, layoutPreview, previewButton, type PreviewScene } from "../src";

const host = () => document.body.appendChild(document.createElement("div"));
const popovers = () => document.querySelectorAll(".hel-popover");
const options = { label: "Show what Small looks like", scene: "small" as const, title: "Small widget", caption: "One thing at a glance." };
const send = (el: Element, type: string) => el.dispatchEvent(new Event(type));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("layoutPreview", () => {
  it("draws each scene, hidden from screen readers", () => {
    for (const scene of ["reactive", "desktop", "mobile", "small", "medium", "large"] as PreviewScene[]) {
      const el = layoutPreview(host(), { scene });
      expect(el.getAttribute("aria-hidden")).toBe("true");
      expect(el.classList.contains(`is-${scene}`)).toBe(true);
      expect(el.querySelector(".hel-preview-window") !== null).toBe(["reactive", "desktop", "mobile"].includes(scene));
      expect(el.querySelectorAll(".hel-preview-extra")).toHaveLength(scene === "medium" ? 1 : scene === "large" ? 2 : 0);
    }
  });
});

describe("previewButton", () => {
  it("is a labelled play button with no second tooltip", () => {
    const b = previewButton(host(), options);
    expect(b.el.getAttribute("aria-label")).toBe(options.label);
    expect(b.el.getAttribute("data-tip")).toBe("");
    expect(b.el.querySelector("svg")).not.toBeNull();
  });

  it("opens after a short hover and closes once the pointer has left", () => {
    const b = previewButton(host(), options);
    send(b.el, "mouseenter");
    expect(popovers()).toHaveLength(0);
    vi.advanceTimersByTime(150);
    expect(popovers()).toHaveLength(1);
    expect(popovers()[0].textContent).toContain("Small widget");
    expect(popovers()[0].textContent).toContain("One thing at a glance.");
    expect(popovers()[0].querySelector(".hel-preview.is-small")).not.toBeNull();
    send(b.el, "mouseleave");
    vi.advanceTimersByTime(150);
    expect(popovers()).toHaveLength(0);
  });

  it("stays open while the pointer is on the preview", () => {
    const b = previewButton(host(), options);
    send(b.el, "mouseenter");
    vi.advanceTimersByTime(150);
    send(b.el, "mouseleave");
    send(popovers()[0], "mouseenter");
    vi.advanceTimersByTime(500);
    expect(popovers()).toHaveLength(1);
  });

  it("opens on focus without taking it, closes on Escape, and on blur", async () => {
    const b = previewButton(host(), options);
    b.el.focus();
    expect(popovers()).toHaveLength(1);
    await Promise.resolve();
    expect(document.activeElement).toBe(b.el);
    expect(b.el.getAttribute("aria-expanded")).toBe("true");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(popovers()).toHaveLength(0);
    expect(b.el.getAttribute("aria-expanded")).toBe("false");
    b.el.click();
    expect(popovers()).toHaveLength(1);
    b.el.blur();
    vi.advanceTimersByTime(150);
    expect(popovers()).toHaveLength(0);
  });

  it("never picks the row it sits beside", () => {
    const onChange = vi.fn();
    choiceList(host(), { multi: true, indicator: "check", value: [], onChange, options: [{ value: "small", text: "Small", trailing: (el) => { previewButton(el, options); } }] });
    document.querySelector<HTMLButtonElement>(".hel-choice-extra button")!.click();
    expect(onChange).not.toHaveBeenCalled();
    expect(popovers()).toHaveLength(1);
  });
});
