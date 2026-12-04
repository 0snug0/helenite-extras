import { renderIcon } from "./icons";

let labelCounter = 0;

export interface SegmentedOption<T extends string> {
  value: T;
  text: string;
  /** A Lucide icon name. With one, the segment shows only the icon, and `text` becomes its accessible name and tooltip. */
  icon?: string;
}

export interface SegmentedOptions<T extends string> {
  label?: string;
  /** Names a group that has no visible `label`. */
  ariaLabel?: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
}

export function segmented<T extends string>(
  parent: HTMLElement,
  o: SegmentedOptions<T>,
): { el: HTMLElement; setValue(v: T): void } {
  const doc = parent.ownerDocument;
  const el = doc.createElement("div");
  el.classList.add("hel-segmented");
  el.setAttribute("role", "group");
  if (o.label) {
    const label = doc.createElement("span");
    label.classList.add("hel-segmented-label");
    label.id = `hel-segmented-label-${++labelCounter}`;
    el.setAttribute("aria-labelledby", label.id);
    label.textContent = o.label;
    el.appendChild(label);
  } else if (o.ariaLabel) {
    el.setAttribute("aria-label", o.ariaLabel);
  } else if (parent.classList.contains("hel-field-control") && parent.dataset.labelledby) {
    el.setAttribute("aria-labelledby", parent.dataset.labelledby);
  }
  let current = o.value;
  const buttons = new Map<T, HTMLButtonElement>();
  const paint = (): void => {
    for (const [value, b] of buttons) b.setAttribute("aria-pressed", String(value === current));
  };
  for (const opt of o.options) {
    const b = doc.createElement("button");
    b.type = "button";
    b.classList.add("hel-segment");
    if (opt.icon) {
      b.classList.add("is-icon");
      b.setAttribute("aria-label", opt.text);
      const icon = doc.createElement("span");
      icon.classList.add("hel-segment-icon");
      renderIcon(icon, opt.icon);
      b.appendChild(icon);
    } else b.textContent = opt.text;
    b.addEventListener("click", () => {
      if (opt.value === current) return;
      current = opt.value;
      paint();
      o.onChange(opt.value);
    });
    buttons.set(opt.value, b);
    el.appendChild(b);
  }
  paint();
  parent.appendChild(el);
  return {
    el,
    setValue(v: T) {
      current = v;
      paint();
    },
  };
}
