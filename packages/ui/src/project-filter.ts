import { renderIcon } from "./icons";
import { button } from "./button";
import { openMenu } from "./menu";
import { statusText } from "./states";

/** Which projects a view shows: the one it is open in, or every one. */
export type ProjectFilterValue = "this" | "all";

export type ProjectFilterOptions =
  | {
      /** The name of the project the view is open in. */
      project: string;
      value: ProjectFilterValue;
      /** A choice other than `value` was picked. Move there (a view keeps it in its state) and draw again. */
      onChange: (v: ProjectFilterValue) => void;
      readOnly?: false;
    }
  /** For a page that always covers every project: a plain "All projects" label where the filter would be. */
  | { readOnly: true };

export const ALL_PROJECTS = "All projects";

function icon(parent: HTMLElement, cls: string, name: string): HTMLElement {
  const el = parent.ownerDocument.createElement("span");
  el.classList.add(cls);
  renderIcon(el, name);
  parent.appendChild(el);
  return el;
}

/**
 * Which projects a page shows: a button with a folder and the project's name, or folders and "All projects", that opens
 * a menu with the two. It keeps no state: it shows `value` until it is drawn again. Put it first in the header.
 */
export function projectFilter(parent: HTMLElement, o: ProjectFilterOptions): HTMLElement {
  if (o.readOnly) {
    const el = statusText(parent, "");
    el.classList.add("hel-project-filter", "is-readonly");
    el.title = "This page covers all projects";
    icon(el, "hel-project-filter-icon", "folders");
    el.append(ALL_PROJECTS);
    return el;
  }
  const { project, value, onChange } = o;
  const choices = [
    { value: "all" as const, title: ALL_PROJECTS, icon: "folders" },
    { value: "this" as const, title: project, icon: "folder" },
  ];
  const now = choices.find((c) => c.value === value) ?? choices[1];
  const el = button(parent, { icon: now.icon, text: now.title }).el;
  el.classList.add("hel-project-filter");
  el.title = now.title;
  el.setAttribute("aria-haspopup", "menu");
  icon(el, "hel-project-filter-chevron", "chevron-down").setAttribute("aria-hidden", "true");
  const open = (): void => {
    const r = el.getBoundingClientRect();
    openMenu(
      choices.map((c) => ({
        title: c.title,
        icon: c.icon,
        checked: c.value === now.value,
        onClick: () => {
          if (c.value !== now.value) onChange(c.value);
        },
      })),
      { x: r.left, y: r.bottom },
      { doc: el.ownerDocument, width: r.width },
    );
  };
  el.addEventListener("click", open);
  // Enter and Space click the button by themselves; the arrows open it too, as they do a dropdown.
  el.addEventListener("keydown", (e) => {
    // While the menu is open its keys are handled, and marked so, before they reach the button.
    if (e.defaultPrevented || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    open();
  });
  return el;
}
