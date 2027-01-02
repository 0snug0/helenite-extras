import { renderIcon } from "./icons";
import { make } from "./states";

export interface LinkCardOptions {
  /** A Lucide icon for what it is, such as `list-todo` for a ticket or `file-text` for a document. */
  icon: string;
  title: string;
  /** Bold before the title: a ticket's id. */
  lead?: string;
  /** The title takes as many lines as it needs, where nothing else shows it whole. The default is one line, cut. */
  wrap?: boolean;
  /** One muted word or two at the end: where it stands, or where it is. */
  meta?: string;
  /** What a hover adds, such as the whole path. A title cut short already shows whole. */
  tooltip?: string;
  onClick: (e: MouseEvent) => void;
}

/** A box, one line high unless `wrap` is set, that opens the thing it names: a ticket or a document, under the message that is about it. */
export function linkCard(parent: HTMLElement, o: LinkCardOptions): HTMLButtonElement {
  const el = make(parent, "button", ["hel-link-card"]) as HTMLButtonElement;
  el.type = "button";
  if (o.wrap) el.classList.add("is-wrapped");
  if (o.tooltip) el.title = o.tooltip;
  const icon = (name: string, cls: string): void => {
    const at = make(el, "span", ["hel-link-card-icon", cls]);
    at.setAttribute("aria-hidden", "true");
    renderIcon(at, name);
  };
  icon(o.icon, "is-kind");
  const title = make(el, "span", ["hel-link-card-title"], o.lead ? undefined : o.title);
  if (o.lead) {
    make(title, "span", ["hel-link-card-lead"], o.lead);
    title.append(` ${o.title}`);
  }
  if (o.meta) make(el, "span", ["hel-link-card-meta"], o.meta);
  icon("arrow-up-right", "is-open");
  el.addEventListener("click", o.onClick);
  return el;
}
