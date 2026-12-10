import { h } from "../dom";

export interface RollingExampleOptions {
  /** What the box could hold, shown one at a time. */
  examples: string[];
  /** How long each one stays, in ms. Default 5000. */
  intervalMs?: number;
  /** The first one shown. Default a random one. */
  start?: number;
}

export interface RollingExampleHandle {
  el: HTMLElement;
  /** Stops the timer. Call it when the box goes away. */
  stop(): void;
}

/** How long an example takes to slide away, after which it is removed (ui-kit.css). */
const ROLL_MS = 600;

/**
 * An example inside an empty text box that rolls upward to the next one every few seconds, since a native placeholder
 * cannot move. It wraps the textarea; the example is hidden from screen readers (give the box a label) and while the box
 * holds text. With reduced motion it swaps without sliding. Needs `ui-kit.css`.
 */
export function rollingExample(box: HTMLTextAreaElement, o: RollingExampleOptions): RollingExampleHandle {
  const win = box.ownerDocument.defaultView ?? window;
  let at = o.start ?? Math.floor(Math.random() * o.examples.length);
  const text = h("div", { cls: "hel-roll-text", attr: { "aria-hidden": "true" } }, h("span", { text: o.examples[at] ?? "" }));
  const el = h("div", { cls: "hel-roll" });
  box.replaceWith(el);
  el.append(box, text);

  // The example starts where typed text would: themes pad and size a textarea differently, so read the box's own.
  const place = () => {
    const s = win.getComputedStyle(box);
    const edge = (side: "top" | "right" | "bottom" | "left") => `calc(${s.getPropertyValue(`border-${side}-width`) || "0px"} + ${s.getPropertyValue(`padding-${side}`) || "0px"})`;
    Object.assign(text.style, { top: edge("top"), right: edge("right"), bottom: edge("bottom"), left: edge("left"), font: s.font, lineHeight: s.lineHeight });
  };
  const sync = () => {
    text.hidden = box.value !== "";
    place();
  };
  box.addEventListener("input", sync);
  sync();

  const timer = win.setInterval(() => {
    if (box.value !== "" || o.examples.length < 2) return;
    at = (at + 1) % o.examples.length;
    place();
    const old = text.lastElementChild as HTMLElement;
    const next = h("span", { cls: "is-in", text: o.examples[at] });
    text.append(next);
    // Lay it out below first, so removing the class slides it in.
    void next.getBoundingClientRect();
    next.classList.remove("is-in");
    old.classList.add("is-out");
    win.setTimeout(() => old.remove(), ROLL_MS);
  }, o.intervalMs ?? 5000);

  return { el, stop: () => win.clearInterval(timer) };
}
