import { renderIcon } from "./icons";
import { chip } from "./badges";
import { button } from "./button";
import { make } from "./states";

/** One result row. `hotkey` is drawn as a `kbd.suggestion-hotkey` at the right, in place of `meta`. */
export interface OmniboxRow {
  title: string;
  icon?: string;
  /** A short faint text at the right: a folder, an address, "Switch to tab". */
  meta?: string;
  hotkey?: string;
  /** A second line under the title, faint and cut with an ellipsis: the line of a note that matched. */
  sub?: string;
  /** The parts of `sub` to mark as matches: [start, end) pairs, in order, as `prepareSimpleSearch` gives them. */
  subMatches?: [number, number][];
  /** Something else to do with the row: an icon button at its right, on the active row only. Shift+Delete runs it. */
  action?: OmniboxRowAction;
}

export interface OmniboxRowAction {
  icon: string;
  /** The button's tooltip and accessible name. */
  label: string;
  /** Run without closing the box or picking the row; the box asks again when it settles. */
  run: () => unknown;
}

/** A titled run of rows. A group with no title draws its rows only (the closing "Search … for" rows). */
export interface OmniboxGroup<R extends OmniboxRow = OmniboxRow> {
  title?: string;
  rows: R[];
}

/** A chip at the start of the box that narrows what is searched (Notes, Commands…). */
export interface OmniboxScope {
  id: string;
  label: string;
  /** The hint in the empty box, and the box's accessible name, while this chip is on. */
  placeholder?: string;
}

/** What a scoped search that found nothing shows: a line saying so, and the text of the row that searches everything. */
export interface OmniboxNoResults {
  message: string;
  action: string;
}

export interface OmniboxOptions<R extends OmniboxRow = OmniboxRow> {
  /** The icon at rest (the tab's: a file, a globe, an app's). It becomes `search` while the box is open. */
  icon: string;
  /** Shown only in an empty box. Default "Search or enter address". */
  placeholder?: string;
  /** The box's accessible name. Default the placeholder. */
  label?: string;
  /** Typed first in an unscoped box, gives that scope ("`>`" → Commands). */
  prefixScopes?: Record<string, OmniboxScope>;
  /** Asked for results whenever the text or scope changes, and when the box opens: answer with `setResults`. */
  onQuery: (query: string, scope: OmniboxScope | null) => void;
  /**
   * Asked when `setResults` has no rows for a scoped box with text. The row it names is active; picking it drops the
   * chip, keeps the text and asks again. `null` hides the list, as without it.
   */
  noResults?: (query: string, scope: OmniboxScope) => OmniboxNoResults | null;
  /** A row was picked (Enter or click). The box closes first. */
  onChoose: (row: R, evt: KeyboardEvent | MouseEvent) => void;
  /** The box opened or closed (Escape, a click elsewhere, a pick). */
  onOpenChange?: (open: boolean) => void;
  /** The element whose width the list spans. Default the box itself. */
  listAnchor?: () => HTMLElement | null;
}

export interface OmniboxOpenOptions {
  scope?: OmniboxScope | null;
  /** The text to start with, selected. Default empty. */
  text?: string;
}

export interface OmniboxHandle<R extends OmniboxRow = OmniboxRow> {
  el: HTMLElement;
  iconEl: HTMLElement;
  /** What the box shows at rest (the location): fill it. Hidden while open. */
  locationEl: HTMLElement;
  input: HTMLInputElement;
  listEl: HTMLElement;
  setIcon(name: string): void;
  open(o?: OmniboxOpenOptions): void;
  close(): void;
  isOpen(): boolean;
  scope(): OmniboxScope | null;
  setScope(scope: OmniboxScope | null): void;
  /** Draws the result list, its first row active. With no rows the list is not shown, unless `noResults` answers. */
  setResults(groups: OmniboxGroup<R>[]): void;
}

let omniboxCounter = 0;

/** Writes `text` into `el`, the matched parts in the suggestion lists' `suggestion-highlight`. */
function drawMatches(el: HTMLElement, text: string, matches: [number, number][]): void {
  let at = 0;
  for (const [from, to] of matches) {
    const start = Math.max(from, at);
    const end = Math.min(to, text.length);
    if (end <= start) continue;
    el.append(text.slice(at, start));
    make(el, "span", ["suggestion-highlight"], text.slice(start, end));
    at = end;
  }
  el.append(text.slice(at));
}

/**
 * A browser address bar: at rest it shows an icon and a location; a click turns it into a text box with grouped results
 * under it. Arrow keys move through every group as one list, Enter picks, Escape puts the location back, and Backspace
 * in an empty box removes the scope chip.
 */
export function omnibox<R extends OmniboxRow = OmniboxRow>(parent: HTMLElement, o: OmniboxOptions<R>): OmniboxHandle<R> {
  const id = `hel-omnibox-${++omniboxCounter}`;
  const placeholder = o.placeholder ?? "Search or enter address";
  const el = make(parent, "div", ["hel-omnibox"]);
  const iconEl = make(el, "span", ["hel-omnibox-icon"]);
  iconEl.setAttribute("aria-hidden", "true");
  const chipSlot = make(el, "span", ["hel-omnibox-scope"]);
  const locationEl = make(el, "div", ["hel-omnibox-location"]);
  const input = make(el, "input", ["hel-input", "hel-omnibox-input"]) as HTMLInputElement;
  input.type = "text";
  input.spellcheck = false;
  input.autocomplete = "off";
  const hint = (scope: OmniboxScope | null) => {
    input.placeholder = scope?.placeholder ?? placeholder;
    input.setAttribute("aria-label", scope?.placeholder ?? o.label ?? placeholder);
  };
  hint(null);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", `${id}-list`);
  input.hidden = true;
  const listEl = make(el, "div", ["hel-popover", "hel-omnibox-list"]);
  listEl.id = `${id}-list`;
  listEl.setAttribute("role", "listbox");
  listEl.hidden = true;
  const body = make(listEl, "div", ["hel-popover-body"]);

  let restIcon = o.icon;
  let opened = false;
  let current: OmniboxScope | null = null;
  let rows: { el: HTMLElement; pick: (evt: KeyboardEvent | MouseEvent) => void; act?: () => void }[] = [];
  /** The row to make active at the next draw: where the row whose action ran was. */
  let keep = -1;
  let active = -1;
  /** The list shows the no-match line: it names the scope, so it goes when the scope does. */
  let noMatch = false;

  const drawIcon = (name: string) => {
    iconEl.replaceChildren();
    renderIcon(iconEl, name);
  };
  drawIcon(restIcon);

  const ask = () => o.onQuery(input.value, current);

  const setActive = (i: number) => {
    rows[active]?.el.classList.remove("is-active");
    rows[active]?.el.setAttribute("aria-selected", "false");
    active = rows.length ? Math.max(0, Math.min(i, rows.length - 1)) : -1;
    const now = rows[active];
    if (!now) return input.removeAttribute("aria-activedescendant");
    now.el.classList.add("is-active");
    now.el.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", now.el.id);
    now.el.scrollIntoView?.({ block: "nearest" });
    // "nearest" stops at the row: a group's first row brings its heading with it, the first row the top of the list.
    const above = now.el.previousElementSibling;
    if (active === 0) body.scrollTop = 0;
    else if (above?.classList.contains("hel-omnibox-group")) above.scrollIntoView?.({ block: "nearest" });
  };

  const place = () => {
    const anchor = o.listAnchor?.();
    if (!anchor || anchor === el) {
      listEl.style.left = "";
      listEl.style.right = "";
      return;
    }
    const a = anchor.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    listEl.style.left = `${a.left - b.left}px`;
    listEl.style.right = `${b.right - a.right}px`;
  };

  const setScope = (scope: OmniboxScope | null) => {
    current = scope;
    hint(scope);
    if (noMatch) {
      reset();
      show();
    }
    chipSlot.replaceChildren();
    if (scope) chip(chipSlot, scope.label, { tone: "accent", onRemove: () => widen() });
  };

  const reset = () => {
    body.replaceChildren();
    rows = [];
    active = -1;
    noMatch = false;
  };

  const show = () => {
    const some = opened && rows.length > 0;
    listEl.hidden = !some;
    input.setAttribute("aria-expanded", String(some));
    if (some) {
      place();
      setActive(Math.max(keep, 0));
    } else input.removeAttribute("aria-activedescendant");
  };

  const addRow = (row: OmniboxRow, pick: (evt: KeyboardEvent | MouseEvent) => void) => {
    const i = rows.length;
    const r = make(body, "div", ["hel-list-row"]);
    r.id = `${id}-row-${i}`;
    r.setAttribute("role", "option");
    r.setAttribute("aria-selected", "false");
    r.title = row.sub ? `${row.title}\n${row.sub}` : row.title;
    if (row.icon) {
      const ic = make(r, "span", ["hel-list-row-icon"]);
      ic.setAttribute("aria-hidden", "true");
      renderIcon(ic, row.icon);
    }
    make(r, "div", ["hel-list-row-title"], row.title);
    if (row.hotkey) make(make(r, "div", ["hel-list-row-meta"]), "kbd", ["suggestion-hotkey"], row.hotkey);
    else if (row.meta) make(r, "div", ["hel-list-row-meta"], row.meta);
    if (row.sub) {
      r.classList.add("has-sub");
      drawMatches(make(r, "div", ["hel-list-row-sub"]), row.sub, row.subMatches ?? []);
    }
    r.addEventListener("mousemove", () => { if (active !== i) setActive(i); });
    let act: (() => void) | undefined;
    const { action } = row;
    if (action) {
      let running = false;
      act = () => {
        if (running) return;
        running = true;
        void Promise.resolve()
          .then(action.run)
          .catch((e) => console.error(e))
          .then(() => {
            running = false;
            if (!opened) return;
            keep = i;
            ask();
          });
      };
      const b = button(r, { variant: "icon", icon: action.icon, label: action.label, onClick: (e) => { e.stopPropagation(); act!(); } });
      b.el.classList.add("hel-omnibox-row-action");
      // The box keeps the focus; the keyboard runs the action with Shift+Delete.
      b.el.tabIndex = -1;
    }
    r.addEventListener("click", (e) => pick(e));
    rows.push({ el: r, pick, act });
  };

  const heading = (text: string) => {
    const h = make(body, "div", ["hel-omnibox-group"], text);
    h.setAttribute("role", "presentation");
    return h;
  };

  /** The no-match row: the chip goes, the text stays and is asked for again. */
  const widen = () => {
    setScope(null);
    input.focus();
    ask();
  };

  const addNoResults = () => {
    const query = input.value.trim();
    const none = opened && current && query ? o.noResults?.(query, current) : null;
    if (!none) return;
    noMatch = true;
    heading(none.message).title = none.message;
    addRow({ title: none.action, icon: "search" }, widen);
  };

  const close = () => {
    if (!opened) return;
    opened = false;
    el.classList.remove("is-open");
    input.hidden = true;
    input.value = "";
    locationEl.hidden = false;
    setScope(null);
    handle.setResults([]);
    drawIcon(restIcon);
    if (el.ownerDocument.activeElement === input) input.blur();
    o.onOpenChange?.(false);
  };

  const open = (oo: OmniboxOpenOptions = {}) => {
    const was = opened;
    opened = true;
    el.classList.add("is-open");
    locationEl.hidden = true;
    input.hidden = false;
    drawIcon("search");
    setScope(oo.scope ?? null);
    input.value = oo.text ?? "";
    input.focus();
    input.select();
    if (!was) o.onOpenChange?.(true);
    ask();
  };

  el.addEventListener("mousedown", (e) => {
    if (opened || (e as MouseEvent).button !== 0) return;
    e.preventDefault();
    open();
  });
  // A press in the list lands before the box loses focus.
  listEl.addEventListener("mousedown", (e) => e.preventDefault());
  input.addEventListener("blur", () => close());
  input.addEventListener("input", () => {
    const v = input.value;
    const prefix = !current && o.prefixScopes ? Object.keys(o.prefixScopes).find((p) => v.startsWith(p)) : undefined;
    if (prefix) {
      setScope(o.prefixScopes![prefix]);
      input.value = v.slice(prefix.length).trimStart();
    }
    ask();
  });
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length) setActive((active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      rows[Math.max(active, 0)]?.pick(e);
    } else if (e.key === "Delete" && e.shiftKey && rows[active]?.act) {
      e.preventDefault();
      e.stopPropagation();
      rows[active].act!();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Backspace" && current && !input.value) {
      e.preventDefault();
      setScope(null);
      ask();
    }
  });

  const handle: OmniboxHandle<R> = {
    el, iconEl, locationEl, input, listEl,
    setIcon: (name) => {
      restIcon = name;
      if (!opened) drawIcon(name);
    },
    open,
    close,
    isOpen: () => opened,
    scope: () => current,
    setScope: (scope) => {
      setScope(scope);
      if (opened) ask();
    },
    setResults: (groups) => {
      reset();
      for (const g of groups) {
        if (!g.rows.length) continue;
        if (g.title) heading(g.title);
        for (const row of g.rows) {
          addRow(row, (evt) => {
            close();
            o.onChoose(row, evt);
          });
        }
      }
      if (!rows.length) addNoResults();
      show();
      keep = -1;
    },
  };
  return handle;
}
