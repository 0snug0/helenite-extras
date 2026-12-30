export type MenuItemSpec =
  | {
      title: string;
      icon?: string;
      danger?: boolean;
      disabled?: boolean;
      /**
       * A heading above the items that follow (a dropdown group's label): not clickable, never checked. Pass it with
       * `disabled: true` and a no-op `onClick`, so a menu that does not style headings shows it as a greyed row.
       */
      heading?: boolean;
      /**
       * A check mark when true; false marks an item that can be checked but is not (a menu of options, one or more on).
       * The helenite module's `ui.menu` draws it, and so does ui-kit's bridge menu (vault apps), through the host.
       */
      checked?: boolean;
      /** Shown on hover. Host-only: ui-kit's bridge menu ignores it. */
      tooltip?: string;
      /**
       * Gets the click or key that picked it, for a choice that asks which keys were held (`ui.once`). Host-only: in a
       * project app's menu there is none.
       */
      onClick: (e?: MouseEvent | KeyboardEvent) => unknown;
    }
  | "separator";

/** Where a menu opens, besides its point: the document to draw in (a popout's), and a least width (a dropdown's own). */
export interface MenuOpenOptions {
  doc?: Document;
  width?: number;
}

/** Opens a context menu at a mouse event or a point (client coordinates in the parent's document). */
export type MenuRenderer = (items: MenuItemSpec[], at: MouseEvent | { x: number; y: number }, o?: MenuOpenOptions) => void;

let renderer: MenuRenderer | null = null;

/** Host runtimes install the menu a part opens (the helenite module's `ui.menu`, or ui-kit's bridge menu). */
export function setMenuRenderer(fn: MenuRenderer | null): void {
  renderer = fn;
}

/** Opens a menu through the installed renderer. Without one (a bare test or preview), nothing opens. */
export function openMenu(items: MenuItemSpec[], at: MouseEvent | { x: number; y: number }, o?: MenuOpenOptions): void {
  renderer?.(items, at, o);
}
