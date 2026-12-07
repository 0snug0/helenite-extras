import { button, type ButtonHandle, type ButtonOptions } from "./button";
import { make } from "./states";

export interface HeroOptions {
  /** The page's headline: one short sentence. Drawn as the page's `h1`. */
  title: string;
  /** One line under the title, in muted text. */
  lead?: string;
  /** The buttons under the lead, in order: the first is usually `variant: "primary"`. */
  actions?: ButtonOptions[];
}

export interface HeroHandle {
  el: HTMLElement;
  /** The action row, to add more controls into (empty and hidden when there are none). */
  actions: HTMLElement;
  buttons: ButtonHandle[];
  setTitle(t: string): void;
  setLead(t: string): void;
}

/**
 * The opening section of a page (a landing page, a site's home): a title, a one-line lead and an action row, centred.
 * In a narrow pane the title steps down a size and the actions stack full width.
 */
export function hero(parent: HTMLElement, o: HeroOptions): HeroHandle {
  const el = make(parent, "section", ["hel-hero"]);
  const title = make(el, "h1", ["hel-hero-title"], o.title);
  let lead: HTMLElement | null = null;
  const setLead = (t: string): void => {
    if (!t) {
      lead?.remove();
      lead = null;
      return;
    }
    lead ??= make(el, "p", ["hel-hero-lead"]);
    el.insertBefore(lead, title.nextSibling);
    lead.textContent = t;
  };
  setLead(o.lead ?? "");
  const actions = make(el, "div", ["hel-hero-actions"]);
  const buttons = (o.actions ?? []).map((a) => button(actions, a));
  return { el, actions, buttons, setTitle: (t) => { title.textContent = t; }, setLead };
}
