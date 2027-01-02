import { afterEach, describe, expect, it, vi } from "vitest";
import { clip, clipNow, linkCard, pictureChoice } from "../src";

const host = () => document.body.appendChild(document.createElement("div"));
afterEach(() => {
  document.body.innerHTML = "";
});

describe("linkCard", () => {
  it("is one button with its kind, title, where it stands and an arrow", () => {
    const onClick = vi.fn();
    const el = linkCard(host(), { icon: "list-todo", title: "TRIP-31 Packing lists", meta: "Working", tooltip: "Ideas/a.md", onClick });
    expect([el.tagName, el.type, el.title]).toEqual(["BUTTON", "button", "Ideas/a.md"]);
    expect([...el.querySelectorAll<HTMLElement>("[data-icon]")].map((i) => i.dataset.icon)).toEqual(["list-todo", "arrow-up-right"]);
    expect(el.textContent).toBe("TRIP-31 Packing listsWorking");
    el.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(linkCard(host(), { icon: "x", title: "A", onClick }).querySelector(".hel-link-card-meta")).toBeNull();
  });

  it("puts a bold lead before the title, and wraps when asked", () => {
    const el = linkCard(host(), { icon: "list-todo", lead: "TRIP-31", title: "Packing lists", wrap: true, onClick: vi.fn() });
    expect(el.querySelector(".hel-link-card-lead")!.textContent).toBe("TRIP-31");
    expect(el.querySelector(".hel-link-card-title")!.textContent).toBe("TRIP-31 Packing lists");
    expect(el.classList.contains("is-wrapped")).toBe(true);
  });
});

describe("pictureChoice", () => {
  it("picks by a press on a picture, which is only looked at, and enlarges by a button of its own", () => {
    const onPick = vi.fn(), onEnlarge = vi.fn();
    const c = pictureChoice(host(), {
      label: "Which one?",
      options: [
        { label: "A", draw: (el) => el.append("one") },
        { label: "B", description: "Wider", draw: (el) => el.append("two") },
      ],
      onPick,
      onEnlarge,
    });
    expect([c.el.getAttribute("role"), c.el.getAttribute("aria-label")]).toEqual(["group", "Which one?"]);
    const picks = [...c.el.querySelectorAll<HTMLButtonElement>(".hel-picture-choice-pick")];
    expect(picks.map((p) => p.getAttribute("aria-label"))).toEqual(["A", "B. Wider"]);
    expect(picks[0]!.querySelector(".hel-picture-choice-picture")!.hasAttribute("inert")).toBe(true);
    c.el.querySelector<HTMLElement>('[aria-label="See B larger"]')!.click();
    expect([onPick.mock.calls, onEnlarge.mock.calls]).toEqual([[], [[1]]]);
    picks[1]!.click();
    expect(onPick).toHaveBeenCalledWith(1);
    c.setDisabled(true);
    expect(picks.every((p) => p.disabled)).toBe(true);
  });
});

describe("clip", () => {
  const long = (el: HTMLElement, height: number) => {
    Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => height });
    el.style.lineHeight = "20px";
  };
  it("cuts what is well over its lines, opens and closes, and keeps up with new text", async () => {
    const el = host();
    long(el, 1000);
    const onToggle = vi.fn();
    clip(el, { lines: 10, onToggle });
    const more = el.nextElementSibling as HTMLElement;
    const button = more.querySelector("button")!;
    expect([el.dataset.clip, more.hidden, button.textContent, button.getAttribute("aria-expanded")]).toEqual(["cut", false, "Show all", "false"]);
    button.click();
    expect([el.dataset.clip, button.textContent, onToggle.mock.calls]).toEqual(["open", "Show less", [[true]]]);
    button.click();
    long(el, 230);
    el.append("shorter");
    await new Promise((r) => setTimeout(r, 0));
    expect([el.dataset.clip, more.hidden]).toEqual(["fits", true]);
  });

  it("measures those drawn with `later` together: all reads, then all writes", () => {
    const log: string[] = [];
    const els = [1, 2, 3].map(() => {
      const el = host();
      el.style.lineHeight = "20px";
      Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => (log.push(`read ${el.dataset.clip ?? "-"}`), 1000) });
      return el;
    });
    for (const el of els) clip(el, { later: true });
    expect([log, els.map((el) => el.dataset.clip)]).toEqual([[], [undefined, undefined, undefined]]);
    clipNow();
    expect(log).toEqual(["read -", "read -", "read -"]);
    expect(els.map((el) => [el.dataset.clip, (el.nextElementSibling as HTMLElement).hidden])).toEqual(Array(3).fill(["cut", false]));
    clipNow();
    expect(log).toHaveLength(3);
  });

  it("measures a `later` one by the next frame if nobody else does", async () => {
    const el = host();
    long(el, 1000);
    clip(el, { lines: 10, later: true });
    await new Promise((r) => requestAnimationFrame(r));
    expect(el.dataset.clip).toBe("cut");
  });
});
