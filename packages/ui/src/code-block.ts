import { button } from "./button";
import { make } from "./states";

export interface CodeBlockOptions {
  /** The box's accessible name. Default "Code". */
  label?: string;
  /** A caption in a head above the code, such as its language (`ts`) or what it is ("Command"). */
  title?: string;
  /**
   * Puts a Copy icon button in the head, at its end. It is called with the code shown; copying is the caller's job
   * (a plugin has `navigator.clipboard`, a vault app ui-kit's `copyText`).
   */
  onCopy?: (code: string) => unknown;
}

/**
 * Source code as written: monospace, selectable, never wrapped (a long line scrolls sideways). Change it with
 * `textContent`. With a `title` or `onCopy` the `<pre>` sits in a frame (`hel-code-frame`) under a head that holds them.
 */
export function codeBlock(parent: HTMLElement, code: string, o: CodeBlockOptions = {}): HTMLPreElement {
  let host = parent;
  if (o.title !== undefined || o.onCopy) {
    host = make(parent, "div", ["hel-code-frame"]);
    const head = make(host, "div", ["hel-code-head"]);
    make(head, "span", ["hel-code-title"], o.title ?? "");
    if (o.onCopy) {
      const copy = button(head, { variant: "icon", icon: "copy", label: `Copy ${(o.label ?? "code").toLowerCase()}`, onClick: () => o.onCopy?.(el.textContent ?? "") });
      copy.el.classList.add("hel-code-copy");
    }
  }
  const el = make(host, "pre", ["hel-code-block"], code) as HTMLPreElement;
  el.tabIndex = 0; // a keyboard scrolls a long line too
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", o.label ?? "Code");
  return el;
}
