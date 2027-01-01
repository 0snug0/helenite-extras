// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SIZE_BOX_MS, sizeBox } from "../src/size-box";

const make = () => {
  const on = { onSmaller: vi.fn(), onLarger: vi.fn(), onReset: vi.fn() };
  const parent = document.body.appendChild(document.createElement("div"));
  const box = sizeBox(() => parent, { label: "Text size", smallerLabel: "Smaller text", largerLabel: "Larger text", ...on });
  const press = (label: string) => parent.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
  return { on, parent, box, press };
};

describe("ui.sizeBox", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("says the size, steps, resets and turns the button at an end off", () => {
    const { on, parent, box, press } = make();
    box.show("24", { atMax: true });
    expect(parent.querySelector(".hel-size-box-value")!.textContent).toBe("24");
    expect(parent.querySelector<HTMLButtonElement>('[aria-label="Larger text"]')!.disabled).toBe(true);
    press("Smaller text");
    expect(on.onSmaller).toHaveBeenCalledOnce();
    box.show("23");
    expect(parent.querySelector<HTMLButtonElement>('[aria-label="Larger text"]')!.disabled).toBe(false);
    [...parent.querySelectorAll("button")].find((b) => b.textContent === "Reset")!.click();
    expect(on.onReset).toHaveBeenCalledOnce();
    expect(parent.querySelectorAll(".hel-size-box")).toHaveLength(1);
  });

  it("goes after its time, and stays while the pointer is on it", () => {
    vi.useFakeTimers();
    const { parent, box } = make();
    box.show("17");
    box.el!.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(SIZE_BOX_MS * 2);
    expect(parent.querySelector(".hel-size-box")).not.toBeNull();
    box.el!.dispatchEvent(new Event("pointerleave"));
    vi.advanceTimersByTime(SIZE_BOX_MS);
    expect(parent.querySelector(".hel-size-box")).toBeNull();
  });
});
