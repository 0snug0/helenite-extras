import { afterEach, describe, expect, it, vi } from "vitest";
import { floatingButton } from "../src";
import { designSystemCss } from "./ds-css";

const host = () => document.body.appendChild(document.createElement("div"));
const press = (el: Element, key: string) => {
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  el.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("floatingButton", () => {
  it("draws each state, alone and combined, and says it to readers", () => {
    const f = floatingButton(host());
    const has = (s: string) => f.button.querySelector(s) !== null;
    expect([has(".hel-floating-ring"), has(".hel-floating-mark"), has(".hel-floating-pen"), has(".hel-count-badge")]).toEqual([false, false, false, false]);
    expect(f.button.getAttribute("aria-label")).toBe("Messages");
    f.setState({ working: true, reply: true, unsent: true });
    expect([has(".hel-floating-ring"), has(".hel-floating-mark"), has(".hel-floating-pen")]).toEqual([true, true, true]);
    // A question's count takes the dot's place.
    f.setState({ reply: true, questions: 2 });
    expect([has(".hel-floating-mark"), has(".hel-count-badge.is-danger")]).toEqual([false, true]);
    expect(f.button.querySelector(".hel-floating-state-text")!.textContent).toBe("2 waiting for an answer, New reply");
  });

  it("opens and closes its panel from the button and Escape, and gives focus back", () => {
    const seen: boolean[] = [];
    const f = floatingButton(host(), { onToggle: (o) => seen.push(o) });
    expect(f.panel.el.hidden).toBe(true);
    f.button.click();
    expect([f.isOpen(), f.panel.el.hidden, f.button.getAttribute("aria-expanded"), f.button.getAttribute("aria-label")]).toEqual([true, false, "true", "Close messages"]);
    expect(f.button.querySelector("[data-icon=chevron-down]")).not.toBeNull();
    const box = f.panel.foot.appendChild(document.createElement("textarea"));
    box.focus();
    press(box, "Escape");
    expect(f.isOpen()).toBe(false);
    expect(document.activeElement).toBe(f.button);
    expect(seen).toEqual([true, false]);
  });

  it("leaves an Escape that something inside used", () => {
    const f = floatingButton(host(), { open: true });
    const list = f.panel.body.appendChild(document.createElement("div"));
    list.addEventListener("keydown", (e) => e.preventDefault());
    press(list, "Escape");
    expect(f.isOpen()).toBe(true);
  });

  it("draws the title as a switch button with a status dot, or as plain text", () => {
    const f = floatingButton(host(), { open: true });
    const click = vi.fn();
    f.panel.title({ text: "A long title", tone: "danger", statusLabel: "Needs an answer", label: "Switch conversation", onClick: click });
    const name = f.panel.head.querySelector<HTMLButtonElement>("button.hel-floating-name")!;
    expect(name.getAttribute("aria-label")).toBe("Switch conversation");
    expect(name.querySelector(".hel-status-dot.is-danger")).not.toBeNull();
    name.click();
    expect(click).toHaveBeenCalled();
    f.panel.title({ text: "Plain" });
    expect(f.panel.head.querySelector("button.hel-floating-name")).toBeNull();
    expect(f.panel.head.querySelectorAll(".hel-floating-name")).toHaveLength(1);
  });

  it("takes the kept size, resizes by the arrow keys and gives the size back once per press", () => {
    const onResize = vi.fn();
    const f = floatingButton(host(), { open: true, size: { width: 400, height: 500 }, onResize });
    const style = f.panel.el.style;
    expect(style.getPropertyValue("--hel-floating-width")).toBe("400px");
    const handle = f.panel.el.querySelector(".hel-floating-resize")!;
    // In the right corner the panel grows to the left and upward.
    press(handle, "ArrowLeft");
    expect(onResize).toHaveBeenLastCalledWith({ width: 416, height: 500 });
    press(handle, "ArrowUp");
    expect(onResize).toHaveBeenLastCalledWith({ width: 416, height: 516 });
    f.setCorner("start");
    press(handle, "ArrowLeft");
    expect(onResize).toHaveBeenLastCalledWith({ width: 400, height: 516 });
    expect(f.el.dataset.corner).toBe("start");
    handle.dispatchEvent(new MouseEvent("dblclick"));
    expect(onResize).toHaveBeenLastCalledWith({ width: 372, height: 440 });
  });

  it("shows one peek at a time; a click opens it, an answer button does not", () => {
    const f = floatingButton(host());
    const click = vi.fn();
    f.peek({ title: "Old", text: "gone" });
    const p = f.peek({ title: "Compare", text: "Which one?", tone: "danger", statusLabel: "Needs an answer", onClick: click });
    expect(f.el.querySelectorAll(".hel-floating-peek")).toHaveLength(1);
    const answer = p.picks.appendChild(document.createElement("button"));
    answer.click();
    expect(click).not.toHaveBeenCalled();
    p.el.querySelector<HTMLElement>(".hel-floating-peek-title")!.click();
    p.el.querySelector<HTMLElement>(".hel-floating-peek-text")!.click();
    expect(click).toHaveBeenCalledTimes(2);
    p.close();
    expect(f.el.querySelector(".hel-floating-peek")).toBeNull();
    f.destroy();
    expect(document.querySelector(".hel-floating")).toBeNull();
  });

  it("keeps a closed chat fold hidden", () => {
    expect(designSystemCss()).toContain(".hel-chat[hidden] { display: none; }");
  });

  it("puts the panel beside the button, at the whole height, in a short parent", () => {
    const css = designSystemCss();
    expect(css).toMatch(/@container hel-floating \(max-height: 328px\) \{[^}]*inset-block: var\(--size-4-2\); inset-inline: auto var\(--hel-floating-above\)/);
    expect(css).toContain("@container hel-floating (max-width: 480px) and (max-height: 328px)");
  });

  it("stands the ring still under reduced motion, fills a narrow parent and keeps actions over the bubble", () => {
    const css = designSystemCss();
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.hel-floating-ring \{[^}]*animation: none/);
    expect(css).toContain("@container hel-floating (max-width: 480px)");
    expect(css).toMatch(/@container hel-floating-panel \(max-width: 480px\)[\s\S]*?\.hel-chat-actions \{ position: absolute/);
  });
});
