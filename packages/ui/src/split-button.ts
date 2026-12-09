import { button } from "./button";
import type { ButtonHandle, ButtonOptions } from "./button";
import { openMenu } from "./menu";
import type { MenuItemSpec } from "./menu";

export interface SplitButtonOptions extends Pick<ButtonOptions, "text" | "icon" | "disabled" | "onClick"> {
  variant?: "default" | "primary";
  /** The other ways of doing it, in the arrow's menu. */
  items: MenuItemSpec[];
  /** The arrow's tooltip and accessible name ("More ways to allow"). */
  label: string;
}

/**
 * Joins an arrow to a button that is already drawn: the arrow opens `items` under it. For the parts that draw their own
 * buttons (a dialog's action row); use `splitButton` otherwise. Returns the arrow.
 */
export function joinMenu(main: HTMLButtonElement, items: MenuItemSpec[], label: string): HTMLButtonElement {
  const doc = main.ownerDocument;
  const wrap = doc.createElement("span");
  wrap.classList.add("hel-split");
  main.replaceWith(wrap);
  wrap.appendChild(main);
  const more = button(wrap, { icon: "chevron-down", label }).el;
  more.classList.add("hel-split-more");
  if (main.classList.contains("mod-cta")) more.classList.add("is-primary", "mod-cta");
  more.setAttribute("aria-haspopup", "menu");
  more.addEventListener("click", () => {
    const r = wrap.getBoundingClientRect();
    openMenu(items, { x: r.left, y: r.bottom }, { doc, width: r.width });
  });
  return more;
}

/** A button with an arrow joined to it: the button does the usual thing, the arrow's menu the others. */
export function splitButton(parent: HTMLElement, o: SplitButtonOptions): ButtonHandle & { more: HTMLButtonElement } {
  const main = button(parent, { text: o.text, icon: o.icon, variant: o.variant ?? "default", disabled: o.disabled, onClick: o.onClick });
  const more = joinMenu(main.el, o.items, o.label);
  more.disabled = o.disabled ?? false;
  return {
    ...main,
    more,
    setDisabled(d) {
      main.setDisabled(d);
      more.disabled = d;
    },
  };
}
