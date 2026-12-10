import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rollingExample, textInput } from "../src";

const examples = ["I want a habit tracker", "I want to plan a trip", "I want a Pomodoro timer"];

function draw(value = "") {
  const box = textInput(document.body, { multiline: true, label: "Describe your idea", value });
  const roll = rollingExample(box, { examples, start: 0 });
  const text = () => roll.el.querySelector<HTMLElement>(".hel-roll-text")!;
  const shown = () => text().lastElementChild!.textContent;
  return { box, roll, text, shown };
}
const type = (box: HTMLTextAreaElement, value: string) => {
  box.value = value;
  box.dispatchEvent(new Event("input"));
};

describe("rollingExample", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("wraps the box and shows an example screen readers skip, moving on every 5 seconds and round again", () => {
    const { box, roll, text, shown } = draw();
    expect(roll.el.firstElementChild).toBe(box);
    expect(text().getAttribute("aria-hidden")).toBe("true");
    expect(shown()).toBe(examples[0]);
    vi.advanceTimersByTime(4999);
    expect(shown()).toBe(examples[0]);
    vi.advanceTimersByTime(1);
    expect(shown()).toBe(examples[1]);
    vi.advanceTimersByTime(10000);
    expect(shown()).toBe(examples[0]);
    vi.advanceTimersByTime(600);
    expect(text().children.length).toBe(1);
  });

  it("hides and stands still while the box holds text", () => {
    const { box, text, shown } = draw();
    type(box, "A scores app");
    expect(text().hidden).toBe(true);
    vi.advanceTimersByTime(15000);
    expect(shown()).toBe(examples[0]);
    type(box, "");
    expect(text().hidden).toBe(false);
    expect(draw("Already typed").text().hidden).toBe(true);
  });

  it("stops when told to", () => {
    const { roll, shown } = draw();
    roll.stop();
    vi.advanceTimersByTime(15000);
    expect(shown()).toBe(examples[0]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
