import { joinField } from "./field";
import { renderIcon } from "./icons";

export interface ToggleOptions {
  value: boolean;
  label: string;
  disabled?: boolean;
  /** Names the switch without showing the label (a row that shows the name elsewhere). */
  hideLabel?: boolean;
  /** A muted line under the label that says what the switch does; it describes the switch to a screen reader. */
  hint?: string;
  /** Draws it as a small checkbox pill ("✓ Worktree") for a row of compact options, in place of the switch. */
  pill?: boolean;
  onChange?: (v: boolean) => void;
}

export interface ToggleHandle {
  el: HTMLElement;
  setValue(v: boolean): void;
  setDisabled(d: boolean): void;
}

let hints = 0;

/**
 * An on/off switch with its label. The switch is Obsidian's `checkbox-container` (with `is-enabled` when on), so a
 * theme's toggle look applies. Clicking the label or the switch, or Space on it, flips it.
 */
export function toggle(parent: HTMLElement, o: ToggleOptions): ToggleHandle {
  const doc = parent.ownerDocument;
  const el = doc.createElement("label");
  el.classList.add("hel-toggle");
  const input = doc.createElement("input");
  input.type = "checkbox";
  // The pill is drawn by its own box and check; the input inside it still takes the focus, the keys and the clicks.
  const box = doc.createElement(o.pill ? "span" : "div");
  if (o.pill) {
    el.classList.add("is-pill");
    box.classList.add("hel-toggle-check");
    box.setAttribute("aria-hidden", "true");
    renderIcon(box, "check");
    el.append(input, box);
  } else {
    input.setAttribute("role", "switch");
    box.classList.add("checkbox-container");
    box.appendChild(input);
    el.appendChild(box);
  }
  if (o.hideLabel) input.setAttribute("aria-label", o.label);
  else {
    const text = doc.createElement("span");
    text.classList.add("hel-toggle-label");
    text.textContent = o.label;
    if (o.hint) {
      el.classList.add("has-hint");
      const id = `hel-toggle-${++hints}`;
      const both = doc.createElement("span");
      both.classList.add("hel-toggle-text");
      const hint = doc.createElement("span");
      hint.classList.add("hel-toggle-hint");
      hint.id = `${id}-hint`;
      hint.textContent = o.hint;
      text.id = `${id}-label`;
      input.setAttribute("aria-labelledby", text.id);
      input.setAttribute("aria-describedby", hint.id);
      both.append(text, hint);
      el.appendChild(both);
    } else el.appendChild(text);
  }

  const setValue = (v: boolean): void => {
    input.checked = v;
    box.classList.toggle("is-enabled", v);
    el.classList.toggle("is-checked", v);
  };
  const setDisabled = (d: boolean): void => {
    input.disabled = d;
    box.classList.toggle("is-disabled", d);
    el.classList.toggle("is-disabled", d);
  };
  setValue(o.value);
  setDisabled(o.disabled ?? false);
  input.addEventListener("change", () => {
    box.classList.toggle("is-enabled", input.checked);
    el.classList.toggle("is-checked", input.checked);
    o.onChange?.(input.checked);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    input.click();
  });
  if (parent.classList.contains("hel-field-control")) {
    // The field's hint and error describe the switch; the toggle's own label still names it.
    input.setAttribute("aria-label", o.label);
    joinField(parent, input);
  }
  parent.appendChild(el);
  return { el, setValue, setDisabled };
}
