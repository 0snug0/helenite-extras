import { renderIcon } from "./icons";
import { make } from "./states";

/** One step of the trail. The last one given is the page the reader is on. */
export interface BreadcrumbItem {
  id: string;
  text: string;
  /** Never shortened, whatever the width: the other steps give way instead. For a short name, such as a chapter number. */
  keep?: boolean;
}

export interface BreadcrumbsOptions {
  /** The trail from the top down; the last item is the current page. */
  items: BreadcrumbItem[];
  /** Called with the id of an earlier item when it is chosen. Without it the earlier items are plain text. */
  onSelect?: (id: string) => void;
  /** The trail's accessible name. Default "Breadcrumbs". */
  label?: string;
}

export interface BreadcrumbsHandle {
  el: HTMLElement;
  setItems(items: BreadcrumbItem[]): void;
}

/**
 * Where a page sits: one line of steps with a chevron between them. The last step is the current page and is not a
 * button; the earlier ones give way first when the line is short, the last one is cut only once they are at their minimum,
 * a `keep` step never is, and every step carries its whole text as its `title`.
 */
export function breadcrumbs(parent: HTMLElement, o: BreadcrumbsOptions): BreadcrumbsHandle {
  const el = make(parent, "nav", ["hel-breadcrumbs"]);
  el.setAttribute("aria-label", o.label ?? "Breadcrumbs");
  const list = make(el, "ol", ["hel-breadcrumbs-list"]);

  const draw = (items: BreadcrumbItem[]): void => {
    list.replaceChildren();
    el.hidden = !items.length; // an empty trail takes no room
    items.forEach((item, i) => {
      const current = i === items.length - 1;
      const li = make(list, "li", ["hel-breadcrumbs-item", ...(current ? ["is-current"] : []), ...(item.keep ? ["is-keep"] : [])]);
      if (i) {
        const sep = make(li, "span", ["hel-breadcrumbs-sep"]);
        sep.setAttribute("aria-hidden", "true");
        renderIcon(sep, "chevron-right");
      }
      let step: HTMLElement;
      if (current) {
        step = make(li, "span", ["hel-breadcrumbs-current"]);
        step.setAttribute("aria-current", "page");
      } else if (o.onSelect) {
        step = make(li, "button", ["hel-breadcrumbs-link"]);
        step.setAttribute("type", "button");
        step.addEventListener("click", () => o.onSelect?.(item.id));
      } else {
        step = make(li, "span", ["hel-breadcrumbs-step"]);
      }
      step.dataset.id = item.id;
      step.setAttribute("title", item.text);
      make(step, "span", ["hel-breadcrumbs-text"], item.text);
    });
  };

  draw(o.items);
  return { el, setItems: draw };
}
