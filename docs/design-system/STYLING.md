# Styling contract

Helenite's design-system parts are styled by the `06*-design-system-*.css` files in `packages/base-theme/css/`. The extra parts that vault apps get from `@helenite/ui-kit` are styled by `packages/ui-kit/src/ui-kit.css`. This page lists every class and variable in both files, so a theme or plugin can restyle a part without reading the stylesheet.

## Rules

- Parts use Obsidian's documented CSS variables (`--text-muted`, `--interactive-accent`, `--size-4-2`, and so on). A `--hel-*` variable exists only where Obsidian has none, and its default is an Obsidian variable.
- Every part's root element has a `hel-<part>` class. Where Obsidian has a class for the same thing, the root also has it: `mod-cta`, `mod-warning`, `clickable-icon`, `setting-item`, `callout`, `dropdown`, `checkbox-container`, `modal-button-container`, `nav-header`.
- Variants are `is-<variant>` (`is-link`, `is-danger`). States are `is-<state>` (`is-busy`, `is-selected`).
- The `--hel-*` variables are declared on `body`, not `:root`. They refer to theme variables such as `--interactive-accent`, and those are defined on `body` (`.theme-light` / `.theme-dark`). A `:root` declaration would resolve them to nothing. Override them on `body` or a descendant.

## Themes and snippets in vault apps

A vault app runs in a sandboxed frame. Every frame loads its stylesheets in this order: the app base, the design-system stylesheet (the parts' styles), the app's own `view.css`, the active theme, then the enabled snippets. Later wins, so a theme or snippet that restyles a `hel-*` class also restyles it inside apps. When the user changes the theme or toggles a snippet, open app frames update live.

An app that sets `theme: isolate` in its `app.md` frontmatter skips the theme and snippet CSS. It still gets the theme's variables and the design-system stylesheet. The default is `theme: inherit`; any other value is a manifest error.

Forwarding does not widen the app's access. An `inherit` app can read the theme's and snippets' CSS text in its own document, but the frame's content security policy is unchanged: network use is still blocked (`img-src` is limited to the app's `net` hosts, and `font-src` allows `data:` only).

## Variables

| Variable | Default | Used by |
| --- | --- | --- |
| `--hel-shadow-xs` | `0 1px 2px rgba(0, 0, 0, 0.05)` | The faint drop under a primary or danger button and a solid callout |
| `--hel-error-ring` | A 1px `--text-error` ring and a faint drop | An input with `aria-invalid="true"` (a `ui.field` showing an error) |
| `--hel-error-focus` | A 1px `--text-error` ring and a 4px red halo | That input while focused |
| `--hel-segment-track` | `var(--background-modifier-hover)` | The muted track behind a `hel-segmented` group's segments |
| `--hel-segment-active-bg` | `var(--background-primary)` | The chosen segment of `hel-segmented` (raised on the track) |
| `--hel-segment-active-fg` | `var(--text-normal)` | The text colour on it |
| `--hel-meter-width` | `56px` | The length of an inline `hel-meter`'s bar (`is-stacked` and `is-bar` fill the width) |
| `--hel-meter-height` | `4px` inline, `6px` stacked and bare, `3px` a ring | The thickness of that bar |
| `--hel-meter-ring-size` | `16px` | The width and height of a ring `hel-meter` (`is-ring`) |
| `--hel-board-lane-width` | `280px` | The width of a `hel-board-lane` |
| `--hel-board-gap` | `var(--size-4-3)` | The space between a `hel-board`'s lanes |
| `--hel-table-ring` | `var(--background-modifier-border)` | The ring around a `hel-table`. This and the other `--hel-table-*` knobs are not declared anywhere: set one on `body` or an ancestor |
| `--hel-table-divider` | `var(--background-modifier-border)` | The hairline between its rows |
| `--hel-table-head` | `var(--background-secondary)` | The wash of its header and group rows |
| `--hel-table-hover` | `var(--background-modifier-hover)` | A body row under the pointer |
| `--hel-table-active` | `var(--background-modifier-active-hover)` | A clickable row while pressed |
| `--hel-table-radius` | `var(--hel-control-radius)` (6px) | The table's corners |
| `--hel-progress-fill` | `var(--interactive-accent)` | The filled part of a loading bar, and the spinner's moving arc. Like the other `--hel-progress-*` variables it is not declared anywhere |
| `--hel-progress-track` | `var(--background-modifier-border)` | The track behind a loading bar, a spinner and a `hel-meter` |
| `--hel-progress-height` | `6px` | The thickness of a loading bar |
| `--hel-slider-track` | `6px` | The thickness of a `hel-slider`'s track (a length, not a colour) |
| `--hel-slider-thumb` | `#fff` | The fill of its thumb |
| `--hel-qr-code-dark` | `#000` | The modules of a `hel-qr-code`. The same in light and dark: keep it dark on light, or a phone may not read it |
| `--hel-qr-code-light` | `#fff` | What is behind them, the quiet zone included |
| `--hel-bar-chart-height` | `110px` | The height of a `hel-bar-chart`'s columns |
| `--hel-bar-chart-color` | `var(--interactive-accent)` | The colour of its bars |
| `--hel-tab-indicator` | `var(--text-normal)` | The underline of the chosen `hel-tab` |
| `--hel-list-row-radius` | `var(--hel-control-radius)` | The corner radius of a `hel-list-row` and a list group's header |
| `--hel-kv-divider` | `var(--background-modifier-border)` | The hairline between the rows of a `hel-kv` |
| `--hel-thread-rail` | `var(--background-modifier-border)` | The rail beside a `hel-thread-replies` list |
| `--hel-thread-indent` | `var(--size-4-3)` | The space on each side of that rail |
| `--hel-modal-side-width` | `300px` | The width of a dialog's `hel-modal-side` column |
| `--hel-modal-side-divider` | `var(--background-modifier-border)` | The hairline between a dialog's content and its side column |
| `--hel-modal-bleed` | `4px` | The room inside a `hel-modal`'s scrolling content for the rings of parts that touch its edges (taken from the frame, so nothing moves) |
| `--hel-pane-header-border` | `var(--background-modifier-border)` | The hairline under a `hel-pane-header` |
| `--hel-subpage-header-bg` | `var(--background-primary)` | The sticky `hel-subpage-header` (it covers the page as it scrolls under) |
| `--hel-subpage-header-border` | `var(--background-modifier-border)` | The hairline under a `hel-subpage-header` |
| `--hel-summary-row-radius` | `var(--hel-control-radius)` | The corners of a clickable `hel-summary-row`'s hover wash and focus ring |
| `--hel-vault-scope-rail` | `var(--background-modifier-border)` | The rail beside a `hel-vault-scope-list` |
| `--hel-toolbar-gap` | `var(--size-4-2)` | The space between a `hel-toolbar`'s controls |
| `--hel-button-active-bg` | `var(--interactive-accent)` | `hel-button.is-active` (a toggled toolbar button) |
| `--hel-button-active-fg` | `var(--text-on-accent)` | The text colour on it |
| `--hel-snackbar-bg` | `var(--background-modifier-message)` | A `hel-notice` (snackbar) background |
| `--hel-snackbar-fg` | `#fff` | Its text |
| `--hel-menu-radius` | `var(--hel-dialog-radius)` (12px) | The corner radius of a menu (`menu`) |
| `--hel-menu-item-radius` | `var(--hel-control-radius)` (6px) | The corner radius of a menu item |
| `--hel-suggest-min-width` | `200px` | The least width of an input suggester (`suggestion-container`) |
| `--hel-suggest-max-width` | `500px` | The width it grows to before a long row wraps (never wider than the window) |
| `--hel-suggest-max-height` | `300px` | How tall it grows before its list scrolls (never taller than the window) |
| `--hel-popover-width` | `320px` | The width of a `hel-popover` (`ui.popover`'s `width` sets it) |
| `--hel-popover-quote-max-height` | `80px` | How tall a popover's quote grows before it scrolls |
| `--hel-floating-tab-width` | `var(--size-4-12)` | The width of the `hel-floating-button` tab. Declared on `hel-floating`, as are the next four |
| `--hel-floating-at` | `50` (`ui.floatingButton` sets it) | Where the tab stands along the edge, 0 to 100 |
| `--hel-floating-tab-height` | `var(--size-4-3)` | Its height |
| `--hel-floating-tab-raised` | `var(--size-4-4)` | Its height when pointed at or focused |
| `--hel-floating-inset` | `var(--size-4-4)` | How far a wide panel stays from the parent's sides |
| `--hel-floating-above` | `var(--size-4-6)` | How far the panel and the peek sit above the bottom edge |
| `--hel-floating-width` | `372px` (`ui.floatingButton` sets it) | The width of a `hel-floating-panel` |
| `--hel-floating-height` | `440px` (`ui.floatingButton` sets it) | Its height |
| `--hel-floating-dx`, `--hel-floating-dy` | `0px` (`ui.floatingButton` sets them) | How far the panel was dragged from its place above the tab, to the right and up |
| `--hel-floating-lift` | `0px` (`ui.floatingBox` sets it) | How far a box that grew is held up, so that it ends inside its parent |
| `--hel-floating-most`, `--hel-floating-next` | computed | The tallest a `hel-floating-box` is drawn, and where its tab's left side stands beside the floating button's. Read only |
| `--hel-floating-w`, `--hel-floating-h`, `--hel-floating-left` | computed | The size the panel (or the peek) is drawn at, and the panel's left side, once held inside the parent. Read only: set the ones above |
| `--hel-floating-panel` | an anchor name | The panel as the anchor its `hel-floating-grips` are placed by. Read only |
| `--hel-toc-width` | `15rem` | The width of the list a `hel-toc.is-ticks` shows over the page |
| `--hel-toc-indent` | `var(--size-4-3)` | How far each level of a `hel-toc` entry sits in from the one above |
| `--hel-toc-tick-width` | `14px` | A level-1 tick; each level below is 3px shorter, and the active one 4px longer |
| `--hel-count-badge-attention-fg` | `var(--text-on-accent)` | The number on a danger `hel-count-badge` (on `--color-red`: about 6:1 in the default dark theme, 5:1 in light) |
| `--hel-callout-solid-fg` | `var(--text-on-accent)` | The text on a solid `hel-callout` |
| `--hel-page-readable-width` | `calc(var(--file-line-width) * 1.25)` | The widest a `hel-page.is-readable` column gets (its padding comes on top) |
| `--hel-card-min` | Set inline by `cardGrid` (150px unless `minWidth` is given) | The minimum card width in a `hel-cards` grid |

### Finesse tokens

The base theme's look comes from Finesse UI (Community, CC BY 4.0). Most of it is Obsidian's own variables (`--interactive-accent` is dark slate in light mode, light slate in dark mode; `--input-radius` and `--button-radius` are 6px; `--modal-radius` is 12px; `--font-default` starts with the bundled Inter). These `--hel-*` tokens fill the gaps. Parts use the rings in place of a 1px border.

| Variable | Default | Used by |
| --- | --- | --- |
| `--hel-ring` | Light: a 1px slate ring at 10% and a 1px drop shadow. Dark: a 1px hairline ring at 10% white | Controls: buttons, inputs, selects (via `--input-shadow`) |
| `--hel-ring-hover` | The same ring, stronger | A control under the pointer (via `--input-shadow-hover`) |
| `--hel-ring-card` | A faint ring and a soft drop shadow | Cards, thumbs (via `--shadow-s`) |
| `--hel-ring-overlay` | A faint ring and a deeper drop shadow | Menus, modals, popovers (via `--shadow-l`) |
| `--hel-ring-focus` | A 1px accent ring and a 4px accent halo | A focused control |
| `--hel-control-radius` | `var(--input-radius)` (6px) | Buttons, inputs, selects, tables |
| `--hel-dropdown-framed-background` | `var(--interactive-normal)` | The fill of a framed dropdown (`is-framed`, or in a `hel-field.is-fill`) |
| `--hel-dropdown-framed-background-hover` | `var(--interactive-hover)` | That fill under the pointer |
| `--hel-dropdown-framed-shadow` | A 1px border ring and a faint drop | The ring of a framed dropdown |
| `--hel-dropdown-framed-shadow-hover` | The same ring, stronger | That ring under the pointer |
| `--hel-card-radius` | `var(--radius-l)` (10px) | Cards |
| `--hel-dialog-radius` | `var(--modal-radius)` (12px) | Dialogs and modals |
| `--hel-badge-radius` | `var(--radius-s)` (4px) | Badges |
| `--hel-chip-radius` | `var(--hel-control-radius)` (6px) | Chips |
| `--hel-corner-shape` | `superellipse(1.5)` | `corner-shape` for smooth-rectangle corners where the engine has it |

## Classes

### Buttons and segmented controls

| Class | What it is |
| --- | --- |
| `hel-button` | A button made by `ui.button`. Also carries `mod-cta` (primary), `mod-warning` (danger) or `clickable-icon` (icon). With the `draggable` option it has `draggable="true"` (grab cursor), and `is-dragging` (50% opacity) while dragged. |
| `hel-split` | The pair made by `ui.splitButton`: a button and the arrow joined to it. |
| `hel-split-more` | The arrow, which opens the menu of other choices. |
| `hel-split-anchor` | A dialog action with `choices`: holds the split pair and its list. |
| `hel-split-menu` | That list, drawn inside the dialog (also a `menu`). |
| `hel-button-icon` | The icon slot inside a button. Hidden when empty. |
| `hel-button-text` | The text slot inside a button. |
| `hel-project-filter` | `ui.projectFilter`: a `hel-button` with its icon, the project's name (a `hel-button-text`, cut with an ellipsis) and a chevron, at most 16em wide. `is-readonly` on the plain "All projects" label, which is a `hel-status-text`. |
| `hel-project-filter-icon` | The folders icon of the read-only label. |
| `hel-project-filter-chevron` | The chevron at the button's end. |
| `hel-segmented` | The group of a `ui.segmented` control. |
| `hel-segmented-label` | The group's label, such as "Editing:". |
| `hel-segment` | One option in the group. `aria-pressed="true"` marks the chosen one. |
| `hel-segment-icon` | The icon of a segment whose option has an `icon`; that segment also has `is-icon` and shows no text. |

Button states and variants: `is-link`, `is-active`, `is-busy` (full colour, with a spinner over the icon or text after 200 ms), `is-dragging`. A `ui.menuButton` is `is-menu` (with `aria-haspopup="menu"`), and shows a small chevron after its text. It is frameless like a dropdown: no fill or ring at rest (`--dropdown-background`, `--dropdown-shadow`), the `--dropdown-background-hover` wash under the pointer and `--hel-ring-focus` on keyboard focus. A primary or danger menu button keeps its fill, and `is-framed` keeps the secondary button's box.

Finesse Buttons and Icon Buttons: the primary (`mod-cta`) is the accent fill with a faint drop; the secondary is the `--interactive-normal` fill inside `--input-shadow`'s ring; the danger (`mod-warning`) darkens a step on hover. Every `hel-button` nudges down half a pixel when pressed, draws `--hel-ring-focus` on keyboard focus and is at 50% opacity when disabled. An icon button (`clickable-icon`) gets the active-hover wash when pressed and 40% opacity when disabled.

Finesse Segmented Control: the segments are joined on the `--hel-segment-track`; each is flat, muted text, normal text on hover; the chosen one (`aria-pressed="true"`) is raised: `--hel-segment-active-bg` with `--hel-ring`. A focused segment draws `--hel-ring-focus`; a disabled one is at 50%.

### Tables

| Class | What it is |
| --- | --- |
| `hel-table` | The `<table>` made by `ui.table`. Finesse-style: a soft ring and 6px corners instead of borders, a muted small header on a faint wash, hairline row dividers. Knobs: `--hel-table-ring`, `--hel-table-divider`, `--hel-table-head`, `--hel-table-hover`, `--hel-table-active`, `--hel-table-radius`. |
| `hel-table-row` | A body row, with a hover wash. `is-clickable` when the table has `onRowClick` (pointer cursor, pressed wash). |
| `hel-table-group` | A group heading row: the header's wash and muted small text. |
| `hel-table-actions` | The right-aligned actions column (header and cells). |
| `hel-table-buttons` | The wrapper around a row's action buttons. |

Cell states: `is-fit` (a `fit: true` column, header and cells: as wide as its content, on one line), `is-link` (clickable cell), `is-default` (faint text), `is-different` (accent, medium weight: a value that differs from the one beside it). A column's `state: (row) => 'default' | 'different'` sets the last two.

### States, badges and dots

| Class | What it is |
| --- | --- |
| `hel-empty` | `ui.emptyState`. Finesse: centered is a quiet panel (dashed `--background-modifier-border-hover` outline, `--hel-card-radius`, secondary background). Variants: `is-inline` (also `setting-item-description`), `is-pane` (also `pane-empty`), both unboxed. An inline empty or error state with something after it keeps a `--size-4-3` space below. |
| `hel-loading` | `ui.loadingState`. Becomes visible after `--hel-loading-delay` (default 200ms; the `delayMs` option sets it). `is-determinate` swaps the spinner for the progress bar (`progress` option or `setProgress`). Colours: `--hel-progress-fill` (default the accent) and `--hel-progress-track`; height `--hel-progress-height` (6px). |
| `hel-spinner` | The loading line's spinning ring (the `hel-spin` animation, slower under reduced motion). |
| `hel-loading-text` | The loading line's text. |
| `hel-progress` | The loading line's bar track (a `progressbar` with `aria-valuenow`); shown only with `is-determinate`. |
| `hel-progress-fill` | The bar's filled part; its width is the progress. |
| `hel-meter` | `ui.meter`: by default a reading on one line (label, short bar, text). `is-stacked` puts the label and text above a full-width bar; `is-bar` is only the bar (a table cell); `is-ring` is only a small ring. Tones: `is-default` (muted fill), `is-accent`, `is-success`, `is-warning`, `is-danger`. Font and label colour come from the parent. |
| `hel-meter-label` | What the meter measures. |
| `hel-meter-bar` | The meter's track, a `progressbar` with `aria-valuenow`, named by the label (`--hel-meter-width`, `--hel-meter-height`, `--hel-progress-track`); left out when there is no value. |
| `hel-meter-fill` | The filled part of that track; its width is the value (a ring's `--hel-meter-value`), its colour the tone. |
| `hel-meter-mark` | The tick across a bar (the `mark` option): the text colour, on a rim of `--background-primary`. |
| `hel-meter-text` | The reading in words, in tabular figures; smaller, muted and right-aligned when stacked. |
| `hel-meter-head` | A stacked meter's first line: the label, and the reading at the end. |
| `hel-meter-sub` | The faint line under a meter (the `sub` option): smaller, muted text. |
| `hel-size-box-host` | The element `ui.sizeBox` draws in, made the box's frame (`position: relative`). |
| `hel-size-box` | `ui.sizeBox`: the box in the top end corner of a page or a note that says its size, with its buttons. |
| `hel-size-box-value` | The size in words or figures, in tabular figures. |
| `hel-bar-chart` | `ui.barChart`: a column chart, the plot over its axis labels. |
| `hel-bar-chart-plot` | The columns on their baseline (`role="img"`, named by the label; `--hel-bar-chart-height`). |
| `hel-bar-chart-col` | One bucket's column, as tall as the plot, with `data-key` and the tooltip. |
| `hel-bar-chart-bar` | The bar in a non-zero column; its height is the share of the largest value (or of `target`, if that is larger), never under 2px (`--hel-bar-chart-color`). |
| `hel-bar-chart-target` | The dashed line of `target`, with its label at the right end. The chart is `has-target`; a column above the target (or `over`) is `is-over`, its bar in `--color-orange`. |
| `hel-bar-chart-axis` | The first and last bucket's labels under the baseline; left out when there are no buckets. |
| `hel-error` | `ui.errorState`, with its retry button. Finesse: centered is a panel with an 8% `--text-error` wash inside a 30% `--text-error` ring (`--hel-card-radius`); the text wraps and the retry button follows it. Variants: `is-inline`, `is-pane`, both unboxed. |
| `hel-error-text` | The message inside `hel-error`; wraps long text. |
| `hel-badge` | `ui.badge`. Tones: `is-default`, `is-accent`, `is-danger`, `is-success`, `is-warning`. Finesse Badges: a 10% tint of the tone (`--hel-badge-tone`, set per tone) inside a hairline ring of it, `--hel-badge-radius` corners, medium weight; the text is the tone's text colour (`--text-accent`, `--text-error`, `--text-success`; normal text for warning). |
| `hel-status-dot` | `ui.statusDot`, an 8px dot. Tones as for badges. `is-pulse` blinks it (the `hel-pulse` animation, off under reduced motion). |
| `hel-status-text` | `ui.statusText`. Tones as for badges. Finesse status text: medium weight, in the tone's text colour (`--text-muted`, `--text-accent`, `--text-error`, `--text-success`, `--text-warning`). Inside a `.status-bar-item` it takes the status bar's size (`--status-bar-font-size`) and tabular figures, so a ticking count keeps its width. |
| `hel-count-badge` | `ui.countBadge`, a solid pill with tabular numbers. `is-accent` (default), `is-danger` (red, `--hel-count-badge-attention-fg` text) or `is-warning` (normal text on an orange tint) is its tone; `is-pulse` blinks it. Hidden (the `hidden` attribute) at 0. In a tab header it is a centred pill with a small gap. |
| `is-overlay` / `hel-has-overlay-badge` | `ui.countBadge(..., { overlay: true })`: a small (14px, 10px text) badge out of the flow on the parent's top-right corner, so what it counts (a ribbon icon) never moves; it takes no clicks. The parent gets `hel-has-overlay-badge` (`position: relative`). |
| `hel-count-badge-icon` | The optional icon before a count badge's number. |
| `hel-count-badge-spoken` | The visually hidden text a screen reader reads for a count badge (the exact count and label). |
| `hel-chip` | `ui.chip`. Tones as for badges. Finesse Chips: the badge treatment (a 10% tint of the tone, `--hel-chip-tone`, inside a hairline ring of it, medium weight, the tone's text colour; normal text for warning) with `--hel-chip-radius` corners (default `--hel-control-radius`, 6px) and no border. |
| `hel-chip-icon` | A chip's leading icon (`icon`), the size of the chip's text. Hidden from screen readers. |
| `hel-chip-remove` | A chip's × button. Also has `clickable-icon`. Fades up and gets a hover fill; `--hel-ring-focus` on keyboard focus. |
| `hel-avatar` | `ui.avatar`: initials in a circle, named for screen readers (and in its tooltip) by the whole text. Finesse Avatars: a soft muted tint inside a hairline ring, medium weight, `--text-normal` text, so light and dark follow the theme. Sizes: `is-small` (20px), `is-medium` (28px, the default), `is-large` (40px). A colour (`is-red`, `is-orange`, `is-yellow`, `is-green`, `is-cyan`, `is-blue`, `is-purple`, `is-pink`) sets `--hel-avatar-color`, which tints the circle and its ring. |
| `hel-swatch` | `ui.swatch`: one CSS value on show, an image named by its label. Kinds: `is-color`, `is-radius`, `is-shadow` (a 28px square), `is-size` (a 64px track, tinted by `--hel-progress-track`), `is-font-family`, `is-font-size`, `is-font-weight` (a 40px box). |
| `hel-art` / `hel-art-image` | `ui.artwork`: a poster at 2:3 (`--hel-art-ratio`) and its picture, a background image. `is-missing` shows the title on a wash instead; a clickable one is a link that lifts on hover. |
| `hel-media-grid` | `ui.mediaGrid`: `is-grid` (equal columns, none narrower than `--hel-media-min`, 150px) or `is-strip` (one row that scrolls sideways). |
| `hel-media-card` | `ui.mediaCard`, a `hel-card` led by artwork. `is-tile` (artwork on top, centred text, the footer at the bottom) or `is-row` (a `--hel-media-row-art` (44px) artwork beside the text); `is-plain` has no ring or padding; `is-focused` has a strong ring (a card a link led to); a selected one is the card's `is-accent`. |
| `hel-media-title` / `hel-media-detail` | A media card's title (two lines, reserved) and its faint description (cut after two). |
| `hel-figures` / `hel-figure` | `ui.figures`: small figures in a wrapping row, or two to a line with `is-columns`. A linked figure is an `a`. |
| `hel-figure-icon` | The icon or mark before a figure. |
| `hel-rating` | `ui.rating`: stars filled to the value in `--hel-rating-color`. `is-none` keeps the space and shows nothing. |
| `hel-rating-base` / `hel-rating-fill` | The empty stars and the filled ones laid over them. |
| `hel-stats` | `ui.statTiles`: a ringed row of tiles, none narrower than `--hel-stat-min` (110px). |
| `hel-stat` / `hel-stat-value` / `hel-stat-label` | One tile (a button, `is-clickable`, when it has `onClick`), its number (`--hel-stat-size`, 24px) and what it counts. |
| `hel-stat.has-art` / `hel-stat-text` | A tile with `art`: the drawing beside its number and label, which `hel-stat-text` stacks. |
| `hel-pie` / `hel-pie-chart` | `ui.pie`: a small inline pie, `--hel-pie-size` (56px) square, one path per slice. |
| `hel-pie-zoom` / `hel-pie-slice` / `hel-pie-label` | The hovered, focused or tapped slice, a little larger in the top layer, with its name, amount and share beside it. |
| `hel-heading` | `ui.sectionHeading`: a title line. `is-level-1` (a page title), `is-level-2`, `is-level-3`. |
| `hel-heading-title` / `hel-heading-extra` / `hel-heading-actions` | The heading, the faint note after it, and the buttons at the end of the line (not shown while empty). |
| `hel-heading-icon` | A `ui.sectionHeading`'s `icon`: a muted Lucide icon before the title. The heading then carries `has-icon` and centres its line. |
| `hel-responsive` | `ui.responsive`: a block that is a size container named `hel-responsive`, with its format in `data-format`. Restyle what is in it with `@container hel-responsive (max-width: 30rem)` or `[data-format="narrow"]`. |
| `hel-column-grid` | `ui.columnGrid`: as many equal columns as fit, none narrower than `--hel-column-min` (240px), one when the pane is narrower. |
| `hel-master-detail` | `ui.masterDetail`: a list pane and an item pane. `data-layout` is `split` (side by side) or `single` (one at a time; `is-open` shows the item). `--hel-master-width` (280px) sizes the list pane when split. |
| `hel-master-detail-master` / `hel-master-detail-detail` | The list pane and the item pane (`hel-master-detail-pane` both). |
| `hel-master-detail-header` / `hel-master-detail-body` | A pane's header that stays put (not drawn while empty) and the body under it that scrolls. |
| `hel-master-detail-back` | The Back button in the item's header, shown only in the `single` layout. |
| `hel-drawer` | `ui.drawer`: a panel at the right edge, full height, a hairline at its left. `data-layout` is `beside` (`--hel-drawer-width`, 400px, wide; the page keeps clear of it) or `cover` (the whole pane). `is-in-view` lies over a plugin's view instead of the frame; `is-opening` is the slide in. On `--layer-sidedock`: above sticky toolbars, below popovers, menus and dialogs. |
| `hel-drawer-head` / `hel-drawer-body` | The header that stays put (not drawn while empty; its first child is the title, which wraps) and the content under it that scrolls. |
| `hel-drawer-resize` | The handle on the left edge of a `resizable` drawer: drag it, use the Left and Right arrows, or double-click for the default width. Not drawn while the drawer covers the page. |
| `hel-month` | `ui.monthGrid`: seven columns of days, each with room for `--hel-month-rows` (3) events. `--hel-month-slot` and `--hel-month-line` size an event. `is-one-line` (`oneLine`): one centred line an event, and lower days. |
| `hel-month-weekday` / `hel-month-day` / `hel-month-num` | The column names, a day (`is-today`, `is-picked`, `is-outside` the month) and its number. |
| `hel-month-events` / `hel-month-event` | A day's events and one of them (a link when it has `onClick`). |
| `hel-month-event-lead` / `hel-month-event-title` | An event's short figure (`--hel-month-lead-color`) and its two-line title. |
| `hel-month-more` / `hel-month-list` | The "+N more" button of a full day, and the list its popover shows. |
| `hel-table-sort` / `hel-table-sort-label` | A sortable column's header button and its label; the arrow keeps its room, shown on the sorted column (`aria-sort`). |
| `hel-table-spacer` | In a tree column, an empty element that holds an expander's room on a row that has nothing to expand. |
| `hel-table-scroll` | The sideways scroller around a table with `minWidth`. |
| `is-fixed` / `is-end` / `is-truncate` / `is-tree` | On `ui.table`: fixed column widths; a right-aligned column; a one-line column cut with an ellipsis (`--hel-table-truncate`, 520px); the column that indents by a row's `data-level`. Rows below another have `is-nested`, rows that cannot be used `is-muted`. |
| `has-text` on `hel-meter.is-bar` | A bare meter with its reading beside the bar (`showText`), at least `--hel-meter-text-width` (4ch). |
| `is-all` | A bar chart axis naming every column (`labels: 'all'`). A column with `onSelect` is a button (`is-clickable`); a `muted` one is `is-muted`. |
| `is-armed` | `ui.button` with `armed`: the second click of a two-click delete, a danger fill at the same size. |
| `hel-frame-dialog` / `hel-frame-dialog-box` | `frameDialog` in `@helenite/ui-kit`: a large dialog an app draws itself (`--hel-frame-dialog-width`, `--hel-frame-dialog-height`). |
| `hel-swatch-fill` | The part of a swatch the value is set on, inline: its background, corners, shadow or width, or the "Aa" of a font. |
| `hel-qr-code` | `ui.qrCode`: an image named by its label, with `--radius-m` corners. It holds one `svg`, whose width is the `size` option, never wider than the place it is in. |
| `hel-qr-code-dark` / `hel-qr-code-light` | The modules of the code, and the white behind them with its quiet zone. |
| `hel-picker-grid` | `ui.pickerGrid`: a radio group of 32px cells that wrap. |
| `hel-picker-cell` | One cell, a `radio` button. Checked (`aria-checked`), an icon cell takes `--hel-button-active-bg` and `--hel-button-active-fg`. `is-color` is a round colour cell. |
| `hel-picker-icon` / `hel-picker-dot` | An icon cell's icon, and a colour cell's 22px round dot (the colour set inline), ringed in `--text-normal` when checked. |

### Form controls, tabs and toolbar

Each control also carries Obsidian's class for the same control, so a theme's look for it applies: `dropdown`, `checkbox-container` (with `is-enabled` when on), `search-input-container`, `slider`. App frames have no Obsidian stylesheet, so the `06*-design-system-*.css` files copy those looks under `:where()`, with no specificity: in the host, base.css and the theme always win.

| Class | What it is |
| --- | --- |
| `hel-field` | `ui.field`. `is-inline` puts the label and the control on one row; `is-fill` (`fill: true`) makes a text box, dropdown, search box, choice list, check list or picker grid in `hel-field-control` take the slot's width; `is-invalid` while an error is shown (its control also gets `aria-invalid="true"`, which rings it in `--hel-error-ring`). |
| `hel-field-label` | The field's `<label>`, medium weight in normal text. |
| `hel-field-control` | The slot the control is drawn into. |
| `hel-field-hint` | The helper text line, in muted text. |
| `hel-field-error` | The error line from `setError`, in `--text-error`. Hidden while there is no error. |
| `hel-input` | `ui.textInput` (and the search box). `is-secret` for a password input; `is-multiline` for a `<textarea>` (`multiline: true`), plus `is-code` for source (`code: true`): monospace, unwrapped, on `--code-background`. Finesse Inputs: `--hel-ring` instead of a border (`--hel-ring-hover` on hover), `--hel-ring-focus` when focused, `--hel-error-ring` when `aria-invalid`, 50% on a secondary background when disabled, faint placeholder. |
| `hel-search` | The `<input>` of `ui.searchInput`, inside Obsidian's `search-input-container` with its `search-input-clear-button`. Ringed and focused as `hel-input`. |
| `hel-select` | `ui.dropdown`'s `<select>`, with `dropdown`. Frameless: no fill or ring at rest, as wide as the chosen option (`field-sizing: content`, at most its slot), the chevron close after the text, the `--background-modifier-hover` wash under the pointer, `--hel-ring-focus` on keyboard focus, 50% opacity when disabled, 6px corners (`--hel-control-radius`). Obsidian's `--dropdown-background`, `--dropdown-background-hover` and `--dropdown-padding`, and `--dropdown-shadow` / `--dropdown-shadow-hover`, set the look, so a theme can bring back a box. `is-framed` (and any dropdown in a `hel-field.is-fill`) draws the filled, ringed box from the `--hel-dropdown-framed-*` variables. `is-compact` is shorter. |
| `is-once` | On a picker (a `hel-select` or a button) whose choice is for this time only: a 1px ring in `--interactive-accent`. `ui.once.mark` adds it, with the words in its name and tooltip. |
| `hel-toggle` | The `<label>` of `ui.toggle`: the `checkbox-container` switch and the label text. `is-disabled` when disabled (50%). Finesse Toggles: the accent track when on, `--toggle-track-color` when off, each a step darker on hover; `--hel-ring-focus` around the switch on keyboard focus. |
| `hel-toggle-label` | The toggle's label text. |
| `hel-toggle-text` | `ui.toggle({ hint })`: the column beside the switch that holds the label and the hint (the toggle gets `has-hint`, and the switch sits at the top). |
| `hel-toggle-hint` | The muted line under the label that says what the switch does; it describes the switch to a screen reader. |
| `hel-toggle.is-pill` | `ui.toggle({ pill: true })`: a checkbox pill for a row of compact options, `--hel-pill-height` (26px) tall: a small rounded `hel-toggle-check` box and the label, muted until hovered or checked (`is-checked`, accent box with a check). The checkbox inside covers the pill and takes the focus ring. |
| `hel-slider` | `ui.slider`'s `<input type="range">`, with `slider`. The track is filled with the accent up to the thumb: `ui.slider` sets `--hel-fill` (a percentage) on it as it moves. |
| `slider-value` | The current value of a range slider, just before its track (`ui.sliderValue`, `ui.slider` with `showValue`, and every `SliderComponent`). Muted, tabular numbers; `--hel-slider-value-chars`, set from the longest value the limits allow, fixes its width so the track never shifts. In a table cell it stays on one line with its track. |
| `hel-tabs` | The tab strip from `ui.tabs`. Finesse Tabs: a flat strip on a hairline; muted text, normal text on hover (with a faint indicator); the chosen tab is normal text with a 2px `--hel-tab-indicator` underline (default `--text-normal`); `--hel-ring-focus` on keyboard focus. |
| `hel-tab` | One tab. `is-active` marks the chosen one. |
| `hel-tab-badge` | The count shown on a tab: a muted pill with tabular numbers; on the chosen tab an accent tint with `--text-accent`. Hidden at 0. |
| `hel-toolbar` | A row of controls made by `ui.toolbar`, on one baseline, `--hel-toolbar-gap` apart (default `--size-4-2`). A search box in it is 16em wide at most, and a dropdown no wider than the toolbar. |
| `hel-toolbar-end` | Add to a child of `hel-toolbar` to push it, and what follows, to the far end. |

### Callouts and cards

| Class | What it is |
| --- | --- |
| `hel-callout` | `ui.callout`, a banner or inline message. Also Obsidian's `callout` with `data-callout` (`info`, `note` for accent, `warning`, `danger`, `success`), so a theme's callout colours apply. Tones: `is-info`, `is-accent`, `is-warning`, `is-danger`, `is-success`. `is-solid` fills it with the tone's colour (`--hel-callout-solid-fg` text, a contrasting action button). Finesse Alerts: an 8% tint of the tone inside a hairline ring of it, 6px corners. |
| `hel-callout-text` | The callout's text. |
| `hel-callout-action` | The callout's button (a `hel-button`). |
| `hel-hero` | `ui.hero`, the opening section of a page: a title, a one-line lead and an action row, centred. Its own size container: under 480px the title steps down to `--h2-size` and the actions stack full width. |
| `hel-hero-title` | The hero's title, at `--h1-size`. |
| `hel-hero-lead` | The hero's one-line lead, muted, at most 40em wide. |
| `hel-hero-actions` | The hero's buttons (each a `hel-button`); hidden when empty. |
| `hel-card` | `ui.card` (and each card of ui-kit's `cardGrid`): a `--hel-ring-card` ring (no border), `--hel-card-radius` corners, head, body and footer slots. In a `hel-cards` grid the ring rises on hover and shows the focus ring while the card's button has focus. Tones (a coloured ring): `is-accent`, `is-warning`, `is-muted`; `is-compact` has less padding. `is-attention` (a card waiting on the user: thick toned border, tint, focus ring, its own interface font with monospace only for code, and roomier choice-list rows with a tinted pick and key hints in muted text that brighten on hover, focus or pick), `is-sticky` (pinned to the top of its pane, with a shadow), `is-prose` (reading text: the body at `--font-ui-medium` on `--line-height-normal`, its blocks a `--size-4-3` apart with their own margins dropped, lists indented, level-3 headings at the body size, and inline `code` as ringed chips on `--code-background`), `is-busy` (ignores the pointer while its action runs) and `is-pulse` (briefly, from `pulse()`). |
| `hel-card-head` | The card's head: icon and title. Hidden while empty. |
| `hel-card-icon` | The head's icon. Also an icon before a settings row's name (`ui.settings.card`'s head). |
| `hel-card-title` | The card's title. |
| `hel-card-body` | The card's content. Its last toolbar, field, key-value list or code block drops its bottom margin (the body's padding is the space under it); with no head, the body keeps the same room above as below. |
| `hel-card-footer` | The card's footer slot (`CardHandle.footer`): a strip under the body with a hairline above and a wash, for actions or a status. Hidden while empty. One wrapping row: a `hel-toolbar` in it fills it without its bottom margin, and a `hel-toolbar-end` child sits at the far end. |
| `hel-disclosure` | `ui.disclosure`: a `hel-card` whose head (a button with `aria-expanded`) opens and closes the body and footer; `is-open` while open. The head has a pointer cursor and an accent outline inside the card on keyboard focus. The body's gap is `--size-4-2`. |
| `hel-disclosure-lead` | The head's slot before the title, for a badge or a chip. Hidden while empty. |
| `hel-disclosure-heading` | The title and summary (a chip put between them keeps its size). A long title wraps; the summary moves to its own line when less than 8em is left beside the title. |
| `hel-disclosure-summary` | The closed head's one-line summary, muted, at the far end, with an ellipsis. Hidden while open or empty. |
| `hel-disclosure-peek` | Content under the head that stays on show while closed. Hidden while empty. |

### Popover

| Class | What it is |
| --- | --- |
| `hel-popover` | `ui.popover`: a floating `role="dialog"` panel at an anchor, `--hel-popover-width` wide, on `--hel-ring-overlay` (no border) with `--hel-card-radius` corners over the primary background. The part places it (`position: fixed`, inline `left` and `top`, and a `max-height` in a short window); `data-side` is `bottom` or `top`. `--layer-popover`, or inside the modal it was opened from. |
| `hel-tooltip` | `ui.tooltip`'s one tip per document in a vault app frame or web page, beside the theme's `.tooltip` (its look: `--tooltip-max-width`, wrapped to the viewport less 8 px, `--layer-tooltip`). The part places it (`position: fixed`, inline `left` and `top`, 4 px inside every edge); `mod-bottom` or `mod-top` says which side of its target it is on. It takes no pointer events. |
| `hel-popover-head` | The popover's head: icon and title. Hidden while empty. |
| `hel-popover-icon` | The head's icon. |
| `hel-popover-title` | The title. A long unbroken one (a file path) wraps. |
| `hel-popover-body` | The popover's content; scrolls when the popover is capped. |
| `hel-popover-quote` | The `<blockquote>` of the `quote` option: muted text as written behind a hairline rail, scrolling past `--hel-popover-quote-max-height`. |
| `hel-popover-footer` | The footer slot (`PopoverHandle.footer`): a strip under the body with a hairline above and a wash. Hidden while empty. |
| `hel-peek` | `ui.peek`: also a `hel-popover`, faded in (not under reduced motion). `is-grow` lies over its anchor at the anchor's width, with no border or padding of its own and `--shadow-l` around it; the body of a `hel-card` in it scrolls. `is-beside` looks like any popover. `is-carried` hides it while its anchor is dragged. |

### Floating button

`ui.floatingButton`: a small tab on the bottom edge of its parent, the panel and the peek above it. While the focus is in the panel it has `--hel-ring-focus`, a filled head and a bright name; a card composer in it then keeps a thin line. In a parent 480px wide or less the panel takes its whole width, has no resize zones and is not dragged. While closed with something to tell, the tab has `is-ask`, `is-error`, `is-reply` or `is-working`.

| Class | What it is |
| --- | --- |
| `hel-floating-host` | Set on the parent: positions it, so the layer covers it. |
| `hel-floating` | The layer over the parent, a size container that takes no clicks of its own, on `--layer-cover`; `is-open` while the panel is, `is-front` on the one last used, `is-over-dialog` on one opened from a dialog. It declares `--hel-floating-button`, `--hel-floating-inset` and `--hel-floating-above`. |
| `hel-floating-button` | The tab, `--hel-floating-tab-width` by `--hel-floating-tab-height`. |
| `hel-floating-icon` | Its chevron, which the states animate. |
| `hel-floating-panel` | The panel, `--hel-floating-above` from the bottom, `--hel-floating-width` by `--hel-floating-height` and never larger than the parent. A chat's message actions in it sit over the bubble's corner. |
| `hel-floating-head` | The line across its top: title, title actions, then actions. The panel is dragged by it; `is-dragging` meanwhile. |
| `hel-floating-title` | The title's slot. |
| `hel-floating-title-actions` | The icon buttons right after the title. Hidden while empty. |
| `hel-floating-actions` | The icon buttons at the end of the head. |
| `hel-floating-name` | The title: a status dot, the text and, when it is a button, a chevron. |
| `hel-floating-name-text` | The title's text, cut with an ellipsis. |
| `hel-floating-chevron` | The chevron of a clickable title. |
| `hel-floating-body` | The panel's content; scrolls. |
| `hel-floating-foot` | Under the body, for the message box. Hidden while empty. |
| `hel-floating-resize` | The button in the panel's top start corner that the arrow keys resize it by; shows on keyboard focus. |
| `hel-floating-grips` | The frame beside the panel, anchored to it, that holds the zones it is pulled by. |
| `hel-floating-grip` | One zone, 8px with 6 outside the panel: `is-n`, `is-s`, `is-e`, `is-w`, `is-ne`, `is-nw`, `is-se` or `is-sw`. An accent line shows on hover and while it is pulled (`is-pulling`). |
| `hel-floating-box` | `ui.floatingBox`'s panel, also `hel-floating-panel`: `560px` wide by default, hanging from its top in the middle and as tall as its content; `is-sized` once it has a height of its own. Its layer is `is-box`. |
| `hel-floating-tab` | The minimized box's tab, also `hel-floating-button`: right of the floating button's, or left of it at the end of the edge; `is-alone` in the middle when there is none. |
| `hel-floating-peek` | The short message above the tab; `is-clickable` when a click on it does something. |
| `hel-floating-peek-head` | The peek's status dot and title, then the caller's buttons. |
| `hel-floating-peek-title` | The peek's title, a button when it is clickable; cut with an ellipsis. |
| `hel-floating-peek-text` | The message, three lines at most. |
| `hel-floating-picks` | A wrapping row of answer buttons, in the peek or in a chat bubble. Hidden while empty. |

### Table of contents

| Class | What it is |
| --- | --- |
| `hel-toc` | `ui.toc`: a `<nav>` named by its title. `is-panel` is a list beside the page; `is-ticks` a column of ticks (`--hel-toc-tick-width` plus padding wide) that shows the list over the page while hovered or focused. `is-collapsed` is a folded panel. |
| `hel-toc-panel` | The head and the list. In `is-ticks` it floats from the column's top on `--hel-ring-overlay` with `--hel-menu-radius` corners, `--hel-toc-width` wide, at `--layer-popover`, and scrolls past 70% of the window. |
| `hel-toc-head` | The head: in a panel the fold button (`hel-toc-toggle`, with `aria-expanded` and a `hel-toc-chevron` turned while folded) and an optional Hide button; in the ticks' list the title and an optional Show button. |
| `hel-toc-title` | The title, small capitals in muted text. |
| `hel-toc-list` | The `<ol>` of entries on a hairline rail (`--background-modifier-border`); it scrolls on its own. Hidden while folded. |
| `hel-toc-item` | One entry, a button, indented `--hel-toc-indent` per level below the first (`--hel-toc-depth`, set inline). The active one (`is-active`, `aria-current="location"`) takes `--nav-item-background-active` and a 2px `--text-normal` bar over the rail. |
| `hel-toc-item.has-dot` | An entry with `dot`: a `hel-status-dot` follows the text, which is cut first. |
| `hel-toc-text` | An entry's text, cut with an ellipsis on one line (the entry itself does not clip, so the bar can sit on the rail). |
| `hel-toc-item.is-group` / `hel-toc-group-chevron` | A group row: a `hel-toc-group-chevron` (one `--hel-toc-indent` wide, so the group's text lines up with the entries under it) then the text, with `aria-expanded`. The chevron is turned while the group is folded (`aria-expanded="false"`), and the `<li>`s of the entries under it are `hidden`. In `is-ticks` the chevron is not drawn and the row is a plain label. |
| `hel-toc-empty` | The line shown when there are no entries. |
| `hel-toc-ticks` / `hel-toc-tick` | The column of ticks (`aria-hidden`; the list is what is read and focused) and one 2px tick in `--text-faint`, shorter per level; the active one is longer and in `--text-normal`. |
| `hel-breadcrumbs` | `ui.breadcrumbs`: a `<nav>` (named "Breadcrumbs") holding one line of steps in `--font-ui-small` muted text. Hidden when it has no steps. |
| `hel-breadcrumbs-list` / `hel-breadcrumbs-item` | The `<ol>` and one step. Earlier steps shrink first, each down to an ellipsis; the current one (`is-current`) is cut only once they are at their minimum. An `is-keep` step (`keep: true`) never shrinks. |
| `hel-breadcrumbs-sep` | The chevron before every step but the first, in `--text-faint` (`aria-hidden`). |
| `hel-breadcrumbs-link` / `hel-breadcrumbs-step` / `hel-breadcrumbs-current` | An earlier step as a button (normal text on hover, `--hel-ring-focus` on focus) or as plain text, and the current page in `--text-normal` with `aria-current="page"`. Each has its whole text as its `title`. |
| `hel-breadcrumbs-text` | A step's text, cut with an ellipsis on one line. |

### Input suggesters

Obsidian's classes, made by `AbstractInputSuggest` and `EditorSuggest` (and the `file` and `folder` settings controls), not by a `ui` part.

| Class | What it is |
| --- | --- |
| `suggestion-container` | The popover under a text box or the editor's cursor. Finesse Menu: the primary background on `--hel-ring-overlay` (no border) with `--hel-menu-radius` corners. On `--layer-menu`, above modals, so a text box in Settings can open it. It opens under its anchor, or above when only that side has room, and gets an inline `max-height` when neither does. The rules for what is inside it have one class's specificity, so a plugin's or theme's row rules win. |
| `suggestion` | The list inside it; scrolls past `--hel-suggest-max-height`. |
| `suggestion-item` | One row: `--hel-menu-item-radius` corners, a hover wash on the chosen one (`is-selected`). A block, so highlighted text stays together and a long path wraps; a `mod-complex` row stays flex. |
| `suggestion-empty` | A muted line a suggester adds in place of rows (`suggestions.addMessage`). |
| `mod-search-suggestion` | On the container of every input and editor suggester, as in Obsidian. It looks like any `suggestion-container`; select it to restyle only these. |

An input suggester follows its text box while the page scrolls or the window resizes, and closes once the box is out of sight.

### Prompts

Obsidian's classes, made by `SuggestModal` and `FuzzySuggestModal` (the command palette and the switchers).

| Class | What it is |
| --- | --- |
| `prompt-input` | The search field. No box of its own: no border, background or focus ring, so the base text field look leaves it out. |
| `suggestion-item` | One result row. A block; add `mod-complex` for a flex row with `suggestion-content` on the left and `suggestion-aux` on the right. |
| `suggestion-highlight` | The letters of a row that matched the search (`renderMatches`): the accent colour, semibold. |

### Pages

| Class | What it is |
| --- | --- |
| `hel-page` | Add to what holds a view's content (`contentEl`, or a wrapper under its tabs): it pads it (`--size-4-3`). A `hel-card` (a disclosure card too), a centered empty or error state, a `hel-stats` row and a `hel-media-grid` that sit in it, or in a `hel-section` directly in it, get the same space above and below them, so stacked ones do not touch. A settings heading that starts the page loses its top padding. For a board use `hel-board-page` instead. `is-readable` makes it a centred column no wider than `--hel-page-readable-width` (a guide, a form). |
| `hel-contents` | A wrapper with no box of its own (`display: contents`), such as the element a framework component draws parts into. Directly in a `hel-page`, what is in it is spaced as the page's own blocks. |

### Boards

| Class | What it is |
| --- | --- |
| `hel-board` | `ui.board`: a row of lanes that fills the height it is given and scrolls sideways (`--hel-board-gap` apart). |
| `hel-board-page` | Add to the board's container: it fills the pane without scrolling, the rows above the board keep their height and the board takes the rest. A `hel-card` among those rows gets a margin below it, and its body scrolls sideways. |
| `hel-board-lane` | One lane, `--hel-board-lane-width` wide. |
| `hel-board-lane-head` | The lane's head slot (`BoardLaneHandle.head`), for its name, count and actions; a `hel-toolbar-end` child sits at the far end. Hidden while empty. With a `hel-board-lane-title` it stays one row: the title wraps and the rest sit level with its first line. |
| `hel-board-lane-title` | The lane's name (`BoardLaneOptions.title`): a `span`, or with `onTitleClick` a `button` that looks like text until hover (`--background-modifier-hover`) or keyboard focus (`--hel-ring-focus`). |
| `hel-board-list` | The lane's cards, scrolling on their own. `is-drop-target` (a dashed accent outline) while a card is dragged over it (or over the rest of its lane). |
| `hel-board-lane-footer` | The slot under the cards (`BoardLaneHandle.footer`), centred. It follows a short list and stays in view under a long one, which scrolls. Hidden while empty. |
| `hel-board-card` | A `hel-card` (`is-compact`) in a lane. `is-clickable` when it opens, `draggable="true"` when it moves (grab cursor); either raises the ring on hover (a toned card keeps its tone). `--hel-ring-focus` while its open button has keyboard focus, `is-dragging` (half opacity) while dragged. |
| `hel-board-card-open` | The open button of a card with `onOpen`: its first child, a sibling of the card's controls. Unseen, covering the card and ignoring the pointer, so the card takes the clicks; it is what the keyboard and screen readers use, and the card draws its focus ring. |
| `hel-board-card-meta` | The card's wrapping row of chips and badges (`BoardCardHandle.meta`). Hidden while empty. |
| `hel-board-card-row` | The card's row above the meta: checkbox, content and actions. Hidden while there is none of them. |
| `hel-board-card-check` | The done checkbox (`BoardCardOptions.check`), also a `hel-check`, level with the content's first line. |
| `hel-board-card-content` | The card's text or markdown (`BoardCardHandle.content`, also `markdown-rendered`), with the margins at its top and bottom edges trimmed. |
| `hel-board-card-actions` | Buttons at the far end of the row (`BoardCardHandle.actions`), level with the first line. Hidden while empty. |

### Check lists and choice lists

| Class | What it is |
| --- | --- |
| `hel-check-list` | `ui.checkList`, a `role=group` of checkboxes (also a form's `multi` field). |
| `hel-check` | One checkbox row (a `<label>`). `is-disabled` when disabled. Finesse Checkboxes: its `<input type=checkbox>` is a 16px box with `--hel-badge-radius` corners and a ring (darker on hover); checked, it fills with the accent (`--interactive-accent-hover` on hover) and shows a check mark in `--text-on-accent`; `--hel-ring-focus` on keyboard focus. |
| `hel-check-body` | The row's text and detail. |
| `hel-check-text` | The row's text. |
| `hel-check-detail` | The row's second line; also a form checkbox field's `detail`. |
| `hel-choice-list` | `ui.choiceList`, a listbox of option rows. `is-multi` when any number can be picked. |
| `hel-choice` | One option row. States: `is-selected`, `is-disabled`; `is-expandable` (top-aligned) when its detail is long (over 60 characters, or more than one line), then `is-open` while that detail is shown in full. In `ui.choose` the rows also have `hel-modal-choice`. Finesse Radio Buttons / Check Circles: a row with `--hel-ring` (its 1px border stays, transparent, for themes), `--hel-ring-hover` and a faint wash on hover, `--hel-ring-focus` on focus; a selected row has a 2px accent ring. |
| `hel-choice-icon` | The row's icon. |
| `hel-choice-body` | The row's title line and detail. |
| `hel-choice-title` | The title line: text and tag. |
| `hel-choice-text` | The option's text. |
| `hel-choice-tag` | The option's tag (a `hel-badge`). |
| `hel-choice-detail` | The option's second line. `is-clamped` keeps a long one to one line with an ellipsis. |
| `hel-choice-more` | The chevron of an `is-expandable` row, turned over while `is-open`. A click opens or closes the detail without picking the option; Right and Left arrow do the same from the keyboard. Hidden from screen readers (the row has `aria-expanded` once toggled). |
| `hel-choice-preview` | The option's `preview`, under its detail inside the row. |
| `hel-choice-key` | The key hint (a `<kbd>`). |
| `hel-choice-indicator` | The 16px circle before a row when the list has an `indicator`, ringed while unpicked: `is-radio` (a radio: filled with the accent and a light centre dot when selected) or `is-check` (a Check Circle: filled with the accent and a check mark when selected). |
| `hel-choice-badge` | The option's `badge` at the end of the row (a `hel-badge`). |
| `hel-choice-item` | The wrapper of an option that has a `trailing` slot: it draws the row's ring (the 2px accent ring when its option is selected), around the option and the slot. |
| `hel-choice-extra` | The `trailing` slot beside the option (outside the `role=option` element). |
| `hel-choice-pick` | A list whose options have `lines`: the wrapper of one option, with its indicator outside the card. A press on it picks. |
| `hel-choice-box` | The card in a `hel-choice-pick`: the option and its lines. It draws the ring, 2px in the accent while its option is selected. |
| `hel-choice-lines` | The option's `lines` inside the card, each a `hel-link-card` without its border, beside the `role=option` element. |

### File and folder trees

A tree keeps Obsidian's DOM (`tree-item`, `tree-item-self`, `tree-item-inner`), and base.css styles its states, set with the `--nav-item-*` variables a theme already uses. The plugin handles the events and adds the classes.

| Selector | What it is |
| --- | --- |
| `.tree-item-self.is-being-dragged` | The row being dragged: half opacity. |
| `.tree-item-self.is-being-dragged-over` | The row the drag would drop on: the hover fill and a dashed accent outline. |
| `.tree-item-self > input.hel-input` | An inline rename box (`ui.textInput` put in place of the row's name): as tall as the row allows, so no row moves, with the design system's focus ring. |

### List rows and groups

With `obsidianClass: 'tree-item'` a row also carries Obsidian's `tree-item-self is-clickable nav-file-title`, its title `tree-item-inner nav-file-title-content` and its tag `nav-file-tag`; with `obsidianClass: 'nav-file-title'` only the `nav-file-*` classes. The row's own looks are under `:where()`, so base.css and a theme win for those rows. A group's chevron also has Obsidian's `collapse-icon`.

| Class | What it is |
| --- | --- |
| `hel-list-row` | `ui.listRow`, a row in a sidebar pane list. `is-active` marks the current one. Finesse list rows: a smooth-rectangle row (`--hel-list-row-radius`), the icon muted until hover (then normal text) and accent on the chosen row, the focus ring of the other controls. For drag reordering the plugin handles the drag events and adds `is-being-dragged` (half opacity) to the dragged row and `is-drop-target` (a dashed accent outline) to the row under it. |
| `hel-list-row-icon` | The row's icon. In a two-line row that also has a status dot, it stands before the dot. Carries `is-accent`, `is-success`, `is-warning` or `is-danger` with `iconTone`, and `is-spinning` with `spin: true`. |
| `hel-list-row-picture` | The row's small square picture (`picture`), in the icon's place: an `img` cropped from the top (`has-image`), or the stand-in icon on a quiet background. In a two-line row it spans the lines. Hidden from screen readers. |
| `hel-list-row-title` | The row's title. |
| `hel-list-row-tag` | The row's tag ("not installed"). |
| `hel-list-row-status` | The row's status badge (`status`: a `hel-badge` with a tone class and a tooltip), after the tag. A long one ends in an ellipsis: at most 40% of the row. |
| `hel-list-row-chips` | The row's line of chips (`chips`), under `sub`. One line, never wrapping; the `hel-chip`s share it and end in an ellipsis. The row also gets `has-chips`, and `has-dot` when it has a status dot. |
| `hel-list-row-chips-more` | The "+N" chip after the first three when a row has five or more; its tooltip names the rest. Keeps its width. |
| `hel-list-row-sub` | The row's second line (`sub`). The row also gets `has-sub`, and `has-dot` when it has a status dot. |
| `has-sub-lines` | On a `hel-list-row` with `subLines` above 1: `sub` wraps to at most `--hel-list-row-sub-lines` lines (set on the row) then ends in an ellipsis, in muted text; the picture or icon stands at the top; the actions sit beside the first line and their room is always kept. |
| `hel-list-row-chevron` | The trailing chevron (`chevron: true`): the row opens something. Faint; nudges right on hover. Hidden from screen readers. |
| `hel-list-row-meta` | The row's faint meta text (a time, a folder). It gives way to the title: at most half the row, then an ellipsis. In a two-line row it ends the title's line. |
| `hel-list-row-actions` | The row's icon buttons, shown on hover, focus or when active. In a two-line or chip row they sit at the end of the second line, which shortens to make room (`--hel-list-row-action-count` on the row holds how many). |
| `hel-list-row-action` | One of those buttons (a `hel-button`). |
| `hel-list-group` | `ui.listGroup`. `is-collapsed` while collapsed. |
| `hel-list-group-header` | The group's header (a `role=button`), drawn as Finesse's section label: small, medium weight, muted, normal text on hover. |
| `hel-list-group-chevron` | The header's chevron. `is-collapsed` turns it. |
| `hel-list-group-title` | The group's title. |
| `hel-list-group-actions` | The header's icon buttons (`actions`), before the count. Always shown. |
| `hel-list-group-action` | One of those buttons (a `hel-button`). `is-active` when pressed. |
| `hel-list-group-count` | The group's count. |
| `hel-list-group-body` | The container for the group's rows. Hidden while collapsed. |

### Code blocks

| Class | What it is |
| --- | --- |
| `hel-code-frame` | The frame `ui.codeBlock` draws with a `title` or `onCopy`: the `--code-background` fill and the `--hel-ring` ring around a head and the `<pre>`, which sits flush in it (no ring of its own; keyboard focus is an inset accent outline). |
| `hel-code-head` | The frame's head: a strip on the `--background-modifier-hover` wash over a hairline. |
| `hel-code-title` | The head's caption, muted small interface text, cut short with an ellipsis. |
| `hel-code-copy` | The head's Copy icon button, at its end. |
| `hel-code-block` | `ui.codeBlock`, a `<pre>` of source code (Finesse has none, so it is drawn from the tokens): the monospace font at `--font-ui-smaller` on the `--code-background` fill inside a hairline ring (`--hel-ring`, the accent focus ring `--hel-ring-focus` on keyboard focus), never wrapped (a long line scrolls sideways) and selectable. The rule is `pre.hel-code-block`, so a reading view's `pre` style does not wrap it. |
| `hel-diff` | `ui.diff`: a list of lines, `--font-ui-small`. |
| `hel-diff-lines` | The lines and gaps in it. |
| `hel-diff-line` | One line: `is-added` (a wash of `--color-green-rgb`), `is-removed` (a wash of `--color-red-rgb`) or `is-same` (`--text-muted`). |
| `hel-diff-sign` | The column with its + or −, left out of a selection. |
| `hel-diff-text` | The line's text, with its spaces kept, wrapped anywhere. |
| `hel-diff-action` | The icon button at the end of a line, with `lineAction`: over the text, shown on hover, on keyboard focus and while the line is `is-picked`. |
| `hel-diff-under` | The place under a line for the caller to draw in, in from the signs. Empty, it takes no room. |
| `hel-diff-gap` | "12 lines not changed", faint and small. |
| `hel-diff-more` | The button that draws more of a long change. |

### Composer and key-value lists

| Class | What it is |
| --- | --- |
| `hel-composer` | `ui.composer`: a text box and a send button. `is-busy` while a submit runs. |
| `hel-composer-input` | The `<textarea>`: the Finesse input ring, hover ring and accent focus ring (`--hel-ring-focus`). |
| `hel-composer-host` | The element `createInput` added, drawn as the box in place of the `<textarea>`: the same fill, text and input, hover and focus rings, at least `--hel-composer-rows` (from `rows`) lines tall, scrolling past `--hel-composer-max-height` (320px). A textarea or input inside gives up its own box. A CodeMirror editor inside gives up its own padding, height and line width; its cursor, selection and placeholder follow the theme, and image embeds are thumbnails `--hel-composer-thumb-size` (52px) tall with the `--hel-composer-thumb-cursor` cursor. |
| `hel-composer.is-card` | `layout: "card"`: one rounded box (`--hel-composer-card-radius`, `--radius-l`) holds the text and its buttons, with the input fill, hover and focus rings; the text inside gives up its own box. |
| `hel-composer-footer` | The card's buttons, floating in its bottom right corner over the text, which runs to the card's bottom edge: the send button (an accent square, `--hel-composer-button-size` 28px) and anything a caller adds before it. The composer keeps its width in `--hel-composer-footer-width`: an editor's last line stops that far short of the right edge, and a textarea's text wraps before it. The attach button floats in the bottom left corner, with the text beside it. A card's textarea grows with its text up to `--hel-composer-max-height` (320px), then scrolls. |
| `hel-markdown-field` | `ui.markdownField`: the Live Preview editor for markdown that is not a file, drawn as the same box as `hel-composer-host`, on its own or inside a composer. Height from `--hel-composer-rows` up to `--hel-composer-max-height` (320px). |
| `hel-composer-send` | The send button (a `hel-button`). With `submitIcon` it is an accented button beside the box, the accent square in a card. |
| `hel-composer-alternate` | The second send button (`alternate`), a plain `hel-button` after Send, with an icon and text. |
| `hel-composer-actions` | With `alternate`, holds Send and it beside an inline box; while the alternate button shows and the composer is under 480px wide, they take a row of their own. |
| `hel-composer-hint` | The line under the box. |
| `hel-composer-attach` | The attach button (`onAttach`), a `clickable-icon` before the box; the composer then has `has-attach`. Muted, normal text on hover. |
| `hel-composer-attachments` | The row of attachment chips above the box; hidden while empty. |
| `hel-composer-attachment` | One chip: a ring (`--hel-ring`) badge-radius pill with `hel-composer-attachment-icon`, `hel-composer-attachment-name` (ellipsised) and `hel-composer-attachment-remove`. |
| `hel-composer-menu` | The "/" menu above the box (`slashCommands`), a `role="listbox"`. |
| `hel-composer-menu-item` | One command; `is-selected` on the highlighted one. `hel-composer-menu-name` and `hel-composer-menu-desc` inside. |
| `hel-kv` | `ui.keyValue`, a `<dl>`. A Finesse-style key-value list (Finesse has none, so it is drawn from the tokens): two columns, the keys muted and medium weight, the values in normal text. |
| `hel-kv-row` | One key and its value. Rows share the list's columns (subgrid) and are split by a `--hel-kv-divider` hairline. |
| `hel-kv-key` | The key (`<dt>`). |
| `hel-kv-value` | The value (`<dd>`). `is-empty` when it shows the empty text. A list value stacks its items without bullets. A list item is `is-new` when `isNew` marks it, plus `is-warning` with `newTone: 'warning'`. An item `flag` marks takes its tone as a class (`is-warning`, drawn in the warning colour) and a badge with the flag's text. A key takes at most 40% of the width and wraps beyond it. |

### Threads

| Class | What it is |
| --- | --- |
| `hel-thread` | `ui.thread`: a threaded conversation (Finesse has none, so it is drawn from the tokens), its entries and event lines spaced apart. A `hel-callout` directly in a list drops its own margin. |
| `hel-thread-entry` | One comment (an `<article>`): its card, then its replies. |
| `hel-thread-replies` | The list under an entry, indented along a `--hel-thread-rail` rail by `--hel-thread-indent`. `is-flat` past `maxIndent` (3): no indent and no rail, so a long back-and-forth is not squeezed. |
| `hel-thread-event` | A muted line for something that happened. It is also a `hel-thread-text`. |
| `hel-thread-text` | `ui.threadText`: text as written, line breaks kept and long words wrapped. |

### Chat

| Class | What it is |
| --- | --- |
| `hel-chat` | `ui.chat`: a conversation drawn as chat (Finesse has none, so it is drawn from the tokens). `is-flat` (`look: 'flat'`) puts every message on the start side over the whole width, with no bubble; the lines between them start where the text does (`--hel-chat-indent`). |
| `hel-chat-message` | One message: an avatar and a column. `is-end` is the reader's own (right side, accent tint, no avatar or name); `is-grouped` continues the message above by the same author (no avatar, closer); `is-warning` rings the bubble in orange; `is-flash` rings it in the accent for a moment after its quote is clicked. |
| `hel-chat-avatar` | The `hel-avatar` beside a start-side message, or beside every message of a flat chat: an icon or the author's initials. |
| `hel-chat-column` | The message's head, quote, bubble and foot, one above another. |
| `hel-chat-head` | The `hel-chat-author` name, the `hel-chat-meta` time and any chips, above the bubble. |
| `hel-chat-author` | The author's name. |
| `hel-chat-role` | What the author does, faint beside the name. |
| `hel-chat-meta` | A faint line beside the name: the time. |
| `hel-chat-quote` | A one-line quote of what the message answers, above the bubble; a click goes to it. |
| `hel-chat-bubble` | The message's text. |
| `hel-chat-foot` | A status under the bubble. |
| `hel-chat-reactions` | The row of reactions under a message. |
| `hel-chat-reaction` | One reaction, a button when it can be pressed; `is-mine` is the reader's own, outlined in the accent. Holds `hel-chat-reaction-emoji` and `hel-chat-reaction-count`. |
| `hel-chat-reaction-emoji` | The emoji. |
| `hel-chat-reaction-count` | How many gave it. |
| `hel-chat-replies` | The last line under a message, which opens its thread: a small face and the number of replies. |
| `hel-chat-actions` | Icon buttons that show on hover or focus. |
| `hel-chat-system` | A centred muted line; `is-warning` adds the `hel-chat-system-icon` and the warning colour. `hel-chat-system-text` holds the words. |
| `hel-chat-system-icon` | The warning icon of an `is-warning` system line. |
| `hel-chat-system-text` | The words of a system line, wrapped anywhere. |
| `hel-chat-divider` | A rule with text in the middle. |
| `hel-chat-fold` | A centred row that folds lines away; `is-open` when its body shows. Under a message it is one small muted line on the text's edge. |
| `hel-chat-fold-row` | The fold's summary line, with its `hel-chat-fold-toggle` button. |
| `hel-chat-fold-toggle` | The button that opens the fold, with a `hel-chat-fold-chevron` that turns when it is open. |
| `hel-chat-fold-chevron` | The fold's chevron. |
| `hel-chat-fold-body` | What the fold holds: a chat of its own. |
| `hel-link-card` | `ui.linkCard`: one line in a box that opens what it names. `is-wrapped` lets the name take more lines. |
| `hel-link-card-icon` | Its icons: `is-kind` at the start, `is-open` (the arrow) at the end. |
| `hel-link-card-title` | The name, cut to one line unless the card is `is-wrapped`. |
| `hel-link-card-lead` | What stands bold before the name, such as a ticket's id. |
| `hel-link-card-meta` | The muted words at the end. |
| `hel-picture-choice` | `ui.pictureChoice`: a grid of pictures to pick from. |
| `hel-picture-choice-cell` | One picture and its enlarge button. |
| `hel-picture-choice-pick` | The button that picks it. |
| `hel-picture-choice-picture` | Where the picture is drawn, cut at a height. |
| `hel-picture-choice-label` | The words under the picture. |
| `hel-picture-choice-description` | The muted line under those. |
| `hel-picture-choice-enlarge` | The icon button over the picture that shows it larger. |
| `hel-clip-more` | `ui.clip`: the "Show all" line. The cut element has `data-clip` (`cut`, `open` or `fits`) and `--hel-clip-lines`. |

### Address bar

| Class | What it is |
| --- | --- |
| `hel-omnibox` | `ui.omnibox`: a browser address bar, one line. At rest the icon and the location (cut with an ellipsis); `is-open` while it is a text box, with a focus ring. |
| `hel-omnibox-icon` | The icon at its start: the tab's at rest, `search` while open. |
| `hel-omnibox-scope` | Where the scope chip (a `hel-chip`, `is-accent`) sits before the text. |
| `hel-omnibox-location` | What it shows at rest, hidden while open. |
| `hel-omnibox-input` | The text box (also a `hel-input`), without a box of its own. |
| `hel-omnibox-list` | The result list under it (also a `hel-popover`), the width of the bar or of its `listAnchor`; its rows are `hel-list-row`s, `is-active` on the one Enter picks. A row with a second line is `has-sub`, the line a `hel-list-row-sub` with its matches in `suggestion-highlight`. |
| `hel-omnibox-row-action` | A result row's own icon button (`action`, with a tooltip), at its right; shown on the active row only, its room kept on the others. |
| `hel-omnibox-group` | A group's small muted title in the list, or the `noResults` line; one line, cut with an ellipsis. |
| `hel-omnibox-star` | A bookmark star beside the bar (a `clickable-icon`); `is-active` fills it in the accent colour when the location is bookmarked. |

### Modals

| Class | What it is |
| --- | --- |
| `hel-modal` | The modal element for `ui.confirm`, `ui.prompt`, `ui.choose`, `ui.form` and `ui.dialog`. Also has `is-confirm`, `is-prompt`, `is-choose`, `is-form` or `is-dialog`; `is-wide` for a dialog with `width: 'wide'`. Finesse dialog: `--hel-ring-overlay` (a faint ring and a deep drop shadow) in place of the border (kept, transparent, so a theme's `--modal-border-color` still has a place), `--hel-dialog-radius` (12px) corners, a 24px frame and a semibold title; the close button is a 6px control with the focus ring. Only `.hel-modal` is styled this way: the Settings modal and plugins' own `Modal`s keep the base look. A vault app's `api.ui.modal` is drawn by the host as a `ui.dialog`, so it looks the same. |
| `hel-modal-body` | The element a `ui.dialog`'s `render` draws into. `has-side-panel` once `ctx.sidePanel()` split it; it is then a size container (`hel-modal-body`) for stacking the columns. |
| `hel-modal-split` | The two columns `ctx.sidePanel()` adds to the body. Each column scrolls on its own, within the height the dialog has left. One column, content first, scrolling as one, while the body is 600px wide or narrower. |
| `hel-modal-main` | The content column, a vertical stack. |
| `hel-modal-side` | The side column (a ticket's properties), `--hel-modal-side-width` wide behind a `--hel-modal-side-divider` hairline. Stacked, it spans the dialog with the hairline above it. |
| `hel-modal-title-icon` | A `ui.dialog`'s `icon`, before the title text in Obsidian's `modal-title`. |
| `hel-modal-back` | A `ui.dialog`'s `back` button: an icon-only `ui.button` (`arrow-left`) before the title text, after `hel-modal-title-icon`. It goes back to the dialog that opened this one. |
| `hel-modal-message` | The message paragraph of a confirm modal, a form's `message`, and a vault app modal's `{ text }` block. Muted text. |
| `hel-modal-label` | A field label: normal text, medium weight, above its input. |
| `hel-modal-input` | A text input. |
| `hel-modal-field` | One field row in a form. |
| `hel-modal-check` | A checkbox row. Its `detail` follows as a `hel-check-detail`. |
| `hel-modal-error` | The inline validation message, and the message of a failed `onConfirm`, `onSubmit` or dialog action. A Finesse error alert (error text on a faint error wash with a faint error ring, control radius) above the actions; hidden while empty. |
| `hel-modal-actions` | The button row at the bottom (Cancel, then the action), right-aligned and pinned to the bottom of a tall modal. The main action is a primary (`mod-cta`) button, or the danger fill (`mod-warning`) for a destructive one. Also Obsidian's `modal-button-container`; `hel-modal-actions`' own spacing wins over base.css's, and a theme's `modal-button-container` rules apply. While an action runs, its button is `is-busy` (with a progress cursor over the row) and the others are disabled. |
| `hel-modal-actions-start` | The start group of `hel-modal-actions`: the `...` menu button and icon-only actions, pushed left (`margin-inline-end: auto`) so Cancel and the main action stay on the right. Only drawn when a dialog has a `menu` or `iconOnly` action. |
| `hel-modal-choices` | The scrolling list of choices: a `hel-choice-list`. Padded by `--hel-modal-bleed` (with the same negative margin), so a focused choice's ring is not clipped. |
| `hel-modal-choice` | One choice: a `hel-choice` (see Choice lists). |

### Settings

| Class | What it is |
| --- | --- |
| `hel-section` | The container `ui.settings.section` returns, under a heading row. |
| `hel-setting-tip` | The info icon after a settings row's name, from `ui.settings.tip` (and `section`, `summaryRow` and `subpageRow` with a `tip`). Its text is the standard tooltip, shown on hover and on focus; the row's description stays one short line. |
| `hel-summary-row` | A `setting-item` with a one-line summary. `is-clickable` when the whole row opens something: Finesse washes it on hover (`--hel-summary-row-radius`; the wash spreads past the row so the text stays put), outlines it in the accent while its chevron has keyboard focus, and fades the chevron (`extra-setting-button`) to faint, nudging it right on hover. `is-subpage` when it opens a sub-page (`ui.settings.subpageRow`). |
| `hel-subpage` | The drill-in page opened by `ui.settings.openSubpage`. While one is open, the tab's content container has `has-subpage` and its other children are hidden. |
| `hel-subpage-header` | The page header: Back button and title. Finesse: sticky at the top of the page on `--hel-subpage-header-bg`, over a hairline (`--hel-subpage-header-border`). |
| `hel-subpage-back` | The Back button: the standard `back` action (`ui.action`, an icon button named "Back"). Takes a ring on hover; focused when the page opens. |
| `hel-subpage-title` | The title text: semibold, one line, ellipsis when long. |
| `hel-settings-card` | `ui.settings.card`: a `hel-card` with no fill whose first child is a `setting-item` (the head; its icon is a `hel-card-icon` in the name, its status a `hel-status-text` under the description), then the `hel-card-body`. |
| `hel-vault-scope` | `ui.settings.vaultScope`: its `setting-item` row (with a `dropdown`) and the list under it. Not drawn with `inline: true`, where the `dropdown` and the list go straight into the given element. |
| `hel-vault-scope-list` | The project list: a `hel-check-list` (or a `hel-empty` line), on a rail (`--hel-vault-scope-rail`) under its row. Has the `hidden` attribute while the scope is all or none. |
| `hel-only-here` | The folder icon `ui.settings.onlyHere` puts first in a row's control. Transparent until the row is hovered or the icon has focus; always shown when set only here (`is-active`) and in a row under 440px. |
| `hel-only-here-line` | "Only in Garden. All projects: On", under the row's description while it is set only here. Also `setting-item-description`. |
| `setting-item is-disabled` | A settings row turned off with `setDisabled(true)` (`ui.settings.row`, or Obsidian's `Setting`). Finesse: the name and description are at 50% and the controls take no pointer input. `setDisabled` also disables the row's own components, which draw their disabled look; a control added to `controlEl` by hand has to be disabled by its owner, so the keyboard skips it too. |
| `setting-item is-wrapping` | A settings row with wide controls (a value box and its buttons): when narrow they drop under the name and description, which would otherwise be squeezed. Add it with `setClass('is-wrapping')`. |

### Notices and menus

| Class | What it is |
| --- | --- |
| `hel-notice` | The message element of the notice made by `ui.notice` (inside Obsidian's `notice`, which draws the bar). Kinds: `is-info`, `is-success`, `is-error`, shown as a small leading dot in the kind's colour (`--hel-notice-tone`). `is-clickable` when it has `onClick` (lighter on hover). Finesse Snackbars: `--hel-snackbar-bg` with `--hel-snackbar-fg` text, 6px corners, `--shadow-l`. |
| `hel-notice-text` | The notice's text, when it has an action. |
| `hel-notice-icon` | The notice's `icon`, before its text. With a body it takes the kind's colour and the place of the dot. |
| `hel-notice-body` | The rows, text and buttons under the heading of a notice with `render` (`has-body` on the `notice`, 320px wide). Link cards and buttons in it are drawn in the bar's own text colour. |
| `hel-notice-action` | The notice's action button (a `hel-button`): pushed to the end, flat, semibold, a light wash on hover. |
| `hel-notice-dismiss` | The dismiss button (`x`, a `hel-button` `is-icon`) at the end of every notice, beside `notice-message`, on a plugin's `new Notice()` too: in the bar's own text colour, with a light wash on hover. |

| Class | What it is |
| --- | --- |
| `menu` | Obsidian's menu, made by `ui.menu`. Finesse Menu: the primary background on `--hel-ring-overlay` (no border), `--hel-menu-radius` corners, small padding. |
| `menu-item` | One item: icon, title, 6px corners, a hover wash. `is-disabled` is at 50%. |
| `menu-item-icon` | The leading icon, muted. The trailing check of a `checked` item (`mod-checked`) is pushed to the end in normal text. |
| `menu-separator` | A hairline between groups. |
| `menu-item.is-danger` | A red label and icon, with a faint red wash on hover (`ui.menu` adds it for `danger: true`; Obsidian's `is-warning` looks the same). |
| `menu-item.is-heading` | A line that is read, not picked: a group's label, or `ui.once.hint()`'s "⌘ click: this time only". Faint, small text at full strength. |

`menu-item.is-danger` is Obsidian's `menu-item` with a red label and icon; `ui.menu` adds it for `danger: true` items. A `checked` item is Obsidian's `menu-item.mod-checked` with its check icon.

### Pane header

| Class | What it is |
| --- | --- |
| `hel-pane-header` | `ui.paneHeader`. Also Obsidian's `nav-header`; holds a `nav-buttons-container` (`role=toolbar`) of icon `hel-button`s that are also `nav-action-button`. Finesse: on a hairline (`--hel-pane-header-border`) with the buttons a little apart; the rest of its look is base.css and the theme. |

### Vault app parts (`@helenite/ui-kit`)

Defined in `packages/ui-kit/src/ui-kit.css`. Only vault apps use these. The parts ui-kit re-exports from `@helenite/ui` (form controls, tabs, toolbar, card, lists and the rest) are styled by those files (above).

| Class | What it is |
| --- | --- |
| `hel-cards` | The grid from `cardGrid`. Its minimum card width is `--hel-card-min`. Each card is a `hel-card` with a `hel-card-body` and `hel-card-title`, with the grid's hover and focus ring (see Callouts and cards). |
| `hel-card-main` | The card's clickable area. |
| `hel-card-poster` | The poster slot of a card. |
| `hel-card-sub` | A card's subtitle. |
| `hel-card-meta` | A card's meta line. |
| `hel-card-badges` | The badge row of a card. |
| `hel-card-remove` | A card's remove button. |
| `hel-poster` | A poster image, or its initial when there is no image. |
| `hel-poster-initial` | The initial shown in place of a missing poster. |
| `hel-poster-item` | One item in a poster row. |
| `hel-poster-title` | A poster item's title. |
| `hel-poster-sub` | A poster item's subtitle. |
| `hel-row-title` | The heading of a poster row. |
| `hel-row-track` | The scrolling track of a poster row. |
| `hel-picker` | The picker from `picker`. |
| `hel-picker-list` | The picker's option list. |
| `hel-option` | One option. States: `is-selected`, `is-active`, `is-disabled`. |
| `hel-option-detail` | An option's second line. |
| `hel-option-none` | The "No matches" line. |
| `hel-cal` | The calendar strip from `calendarStrip`. |
| `hel-cal-day` | One day. States: `is-today`, `is-selected`. |
| `hel-cal-dow` | The weekday name. |
| `hel-cal-num` | The day number. |
| `hel-cal-dots` | The row of event dots. |
| `hel-dot` | One event dot. |
| `hel-cal-more` | The "+n" overflow count. |
| `hel-preview` | `layoutPreview`: a looping, decorative drawing of a Helenite window. `is-screens` (with `is-reactive`, `is-desktop` or `is-mobile`) is a window that changes width; `is-widget` (with `is-small`, `is-medium` or `is-large`) is a widget and a click that opens the full view. Holds still with reduced motion. |
| `hel-preview-window` | A screens drawing's window. |
| `hel-preview-grid` | The blocks inside that window. |
| `hel-preview-left` | A widget drawing's left side bar. |
| `hel-preview-main` | Its main area. |
| `hel-preview-tabs` | The tab bar of the main area. |
| `hel-preview-lines` | The placeholder text of the main area. |
| `hel-preview-right` | The right side panel, which holds the widget. |
| `hel-preview-card` | The widget. Its height is `--hel-preview-card`, set by the size. |
| `hel-preview-score` | The widget's headline. |
| `hel-preview-extra` | The lines a medium or large widget adds under the headline. |
| `hel-preview-tabrow` | A large widget's tabs. |
| `hel-preview-full` | The full view that opens on the click. |
| `hel-preview-cursor` | The pointer that does the clicking. |
| `hel-preview-title` | The title under the drawing in `previewButton`'s popover. |
| `hel-preview-caption` | The sentence under that title. |
| `hel-roll` | `rollingExample`: the wrapper around a textarea and its example. |
| `hel-roll-text` | The example over the empty box, hidden once the box holds text. Its `<span>` is `is-in` while waiting below to slide in and `is-out` while sliding away. |

## Example

Make a primary button's pressed colour a theme colour, and give badges square corners:

```css
body {
  --hel-segment-active-bg: var(--color-purple);
  --hel-segment-active-fg: var(--background-primary);
}
.hel-badge { border-radius: 0; }
```

Select by the `hel-` class and an `is-` variant. Do not select by the part's element or by Obsidian's class alone (`.mod-cta` matches every Obsidian button, not just Helenite's).
