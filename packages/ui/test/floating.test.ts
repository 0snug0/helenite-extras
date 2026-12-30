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
  it("shows the first state that applies and says them all in its name", () => {
    const f = floatingButton(host());
    const see = () => [["ask", "error", "reply", "working"].filter((x) => f.button.classList.contains(`is-${x}`)).join(" "), f.button.querySelector("[data-icon]")!.getAttribute("data-icon"), f.button.getAttribute("aria-label")];
    expect(see()).toEqual(["", "chevron-up", "Messages"]);
    f.setState({ working: true, unsent: true });
    expect(see()).toEqual(["working", "chevron-up", "Working, unsent text"]);
    f.setState({ working: true, reply: true });
    expect(see()).toEqual(["reply", "chevrons-up", "Working, new reply"]);
    f.setState({ reply: true, error: true });
    expect(see()).toEqual(["error", "chevron-up", "Error, new reply"]);
    f.setState({ working: true, error: true, questions: 2 });
    expect(see()).toEqual(["ask", "chevron-up", "Working, 2 waiting for an answer, error"]);
    f.button.click();
    expect(see()).toEqual(["", "chevron-down", "Close messages"]);
  });

  it("keeps the chevron while it stays the same, so a one-time animation does not replay", () => {
    const f = floatingButton(host(), { state: { reply: true } });
    const svg = f.button.querySelector("svg");
    f.setState({ reply: true, unsent: true });
    expect(f.button.querySelector("svg")).toBe(svg);
  });

  it("has a slot between the title and the end of the head, which a new title keeps", () => {
    const { panel } = floatingButton(host());
    const beside = panel.titleActions.appendChild(document.createElement("button"));
    panel.title({ text: "Plan" });
    panel.title({ text: "Another" });
    expect([...panel.head.children].map((c) => c.className)).toEqual(["hel-floating-title", "hel-floating-title-actions", "hel-floating-actions"]);
    expect(panel.titleActions.firstChild).toBe(beside);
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

  it("closes on an Escape from anywhere nothing else takes it", () => {
    const f = floatingButton(host(), { open: true });
    const word = f.panel.body.appendChild(document.createElement("p"));
    const elsewhere = document.body.appendChild(document.createElement("div"));
    for (const from of [word, f.button, elsewhere, document.body]) {
      f.setOpen(true);
      press(from, "Escape");
      expect(f.isOpen()).toBe(false);
    }
    f.setOpen(true);
    // A field, a dialog and a listener that prevents it each keep theirs.
    const field = elsewhere.appendChild(document.createElement("input"));
    press(field, "Escape");
    const used = document.body.appendChild(document.createElement("div"));
    used.addEventListener("keydown", (e) => e.preventDefault());
    press(used, "Escape");
    const modal = document.body.appendChild(document.createElement("div"));
    modal.className = "modal-container";
    press(document.body, "Escape");
    expect(f.isOpen()).toBe(true);
    modal.remove();
    f.destroy();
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
    // Centred, the panel grows both ways: the width changes by twice the step.
    press(handle, "ArrowLeft");
    expect(onResize).toHaveBeenLastCalledWith({ width: 432, height: 500 });
    press(handle, "ArrowUp");
    expect(onResize).toHaveBeenLastCalledWith({ width: 432, height: 516 });
    press(handle, "ArrowRight");
    expect(onResize).toHaveBeenLastCalledWith({ width: 400, height: 516 });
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

  it("is a tab on the bottom edge, fills a narrow parent, stands still under reduced motion and keeps actions over the bubble", () => {
    const css = designSystemCss();
    expect(css).toMatch(/button\.hel-floating-button \{ inset-block-end: 0; left: clamp\([^;]*var\(--hel-floating-at\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.hel-floating-button \.hel-floating-icon \{ animation: none/);
    expect(css).toContain("@container hel-floating (max-width: 480px)");
    expect(css).toMatch(/@container hel-floating-panel \(max-width: 480px\)[\s\S]*?\.hel-chat-actions \{ position: absolute/);
  });
});
