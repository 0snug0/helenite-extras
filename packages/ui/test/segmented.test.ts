import { describe, expect, it, vi } from "vitest";
import { field, segmented } from "../src";

const host = () => document.body.appendChild(document.createElement("div"));
const opts = [
  { value: "a", text: "A" },
  { value: "b", text: "B" },
];

describe("segmented", () => {
  it("in a field (and without its own label) the field's label names the group", () => {
    const f = field(host(), { label: "Appearance" });
    const s = segmented(f.control, { options: opts, value: "a", onChange: () => {} });
    expect(s.el.getAttribute("aria-labelledby")).toBe(f.el.querySelector("label")!.id);
  });

  it("renders .hel-segmented > button.hel-segment per option, aria-pressed on the value, optional .hel-segmented-label text", () => {
    const s = segmented(host(), { label: "Mode", options: opts, value: "b", onChange: () => {} });
    expect(s.el.classList.contains("hel-segmented")).toBe(true);
    const segs = s.el.querySelectorAll(":scope > button.hel-segment");
    expect(segs.length).toBe(2);
    expect(segs[0].getAttribute("aria-pressed")).toBe("false");
    expect(segs[1].getAttribute("aria-pressed")).toBe("true");
    expect(s.el.querySelector(".hel-segmented-label")?.textContent).toBe("Mode");
    expect(segmented(host(), { options: opts, value: "a", onChange: () => {} }).el.querySelector(".hel-segmented-label")).toBeNull();
  });

  it("clicking another segment calls onChange once with its value; clicking the active one does not", () => {
    const onChange = vi.fn();
    const s = segmented(host(), { options: opts, value: "a", onChange });
    const [a, b] = Array.from(s.el.querySelectorAll<HTMLButtonElement>("button"));
    a.click();
    expect(onChange).not.toHaveBeenCalled();
    b.click();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("b");
    expect(b.getAttribute("aria-pressed")).toBe("true");
    s.setValue("a");
    expect(a.getAttribute("aria-pressed")).toBe("true");
  });

  it("names the group via aria-labelledby pointing at the label span", () => {
    const s = segmented(host(), { label: "Mode", options: opts, value: "a", onChange: () => {} });
    const label = s.el.querySelector(".hel-segmented-label")!;
    expect(label.id).toBeTruthy();
    expect(s.el.getAttribute("aria-labelledby")).toBe(label.id);
    const t = segmented(host(), { label: "Other", options: opts, value: "a", onChange: () => {} });
    expect(t.el.querySelector(".hel-segmented-label")!.id).not.toBe(label.id);
    expect(segmented(host(), { options: opts, value: "a", onChange: () => {} }).el.hasAttribute("aria-labelledby")).toBe(false);
  });
});

describe("segmented with icons", () => {
  const iconOpts = [
    { value: "board", text: "Board", icon: "kanban" },
    { value: "list", text: "List", icon: "list" },
  ];

  it("an option with an icon draws only the icon, and its text is the segment's aria-label", () => {
    const s = segmented(host(), { ariaLabel: "Board or list", options: iconOpts, value: "board", onChange: () => {} });
    const segs = Array.from(s.el.querySelectorAll<HTMLButtonElement>("button.hel-segment"));
    expect(segs.map((b) => b.getAttribute("aria-label"))).toEqual(["Board", "List"]);
    for (const b of segs) {
      expect(b.classList.contains("is-icon")).toBe(true);
      expect(b.querySelector(".hel-segment-icon")).not.toBeNull();
      expect(b.textContent).toBe("");
    }
  });

  it("ariaLabel names a group with no visible label; a visible label wins", () => {
    const s = segmented(host(), { ariaLabel: "Board or list", options: iconOpts, value: "board", onChange: () => {} });
    expect(s.el.getAttribute("aria-label")).toBe("Board or list");
    expect(s.el.querySelector(".hel-segmented-label")).toBeNull();
    const t = segmented(host(), { label: "Layout", ariaLabel: "x", options: iconOpts, value: "board", onChange: () => {} });
    expect(t.el.hasAttribute("aria-label")).toBe(false);
    expect(t.el.hasAttribute("aria-labelledby")).toBe(true);
  });

  it("text options keep their visible text and no aria-label", () => {
    const s = segmented(host(), { options: opts, value: "a", onChange: () => {} });
    const b = s.el.querySelector("button")!;
    expect(b.textContent).toBe("A");
    expect(b.hasAttribute("aria-label")).toBe(false);
  });
});
