# Demo videos we could make next

Five more demos, on top of `write`, `agent`, `queue` and `build`. Nothing is built yet: pick the ones you want.

| Demo | Shows | Theme colour change | Format | Length |
| --- | --- | --- | --- | --- |
| [`plugin`](#1-plugin-make-a-plugin) | A new plugin, from a sentence to a button in Helenite | No | `packages/demos` | 18 s |
| [`webapp`](#2-webapp-make-a-web-app) | A site built in Helenite, then exported for the web | Yes, at the end | `packages/demos` | 18 s |
| [`reactive`](#3-reactive-one-app-any-width) | One app in a tab, a side panel and a note | No | Real app recording | 15 s |
| [`widget`](#4-widget-a-widget-made-in-helenite) | A widget made by asking for it | Yes, at the end | `packages/demos` | 18 s |
| [`theme`](#5-theme-your-own-colour) | Recolouring the whole workspace | Yes, it is the demo | `packages/demos` | 14 s |

**Order to make them:** `theme`, `widget`, `plugin`, then `reactive` and `webapp`. `theme` is the smallest, and the colour step it adds to the player is reused by `widget` and `webapp`.

All sample content is made up.

## 1. `plugin`: make a plugin

A plugin changes Helenite itself, where `build` shows an app that runs inside it.

1. Type: "Add a button that counts the words in this folder".
2. The agent asks one question: a side panel or a status line. **Side panel** is picked.
3. A code card shows a few lines of `main.ts`.
4. A system line: "Plugin reloaded". No restart.
5. The side panel opens with the counts for three made-up notes.
6. Caption: "Your workspace, your tools".

## 2. `webapp`: make a web app

1. Type: "Make a small site for the Saturday Seed Swap".
2. The agent writes two pages (the `app-site` template).
3. The site opens as a tab: a home page and a schedule page.
4. A system line shows `npm run build:web` finishing.
5. The same page is drawn in a browser frame.
6. The accent turns from the starting colour to teal, in the tab.

The browser frame keeps the site's own look. A Helenite theme does not restyle an exported site, so the video must not suggest it does.

## 3. `reactive`: one app, any width

This is the one to record from the real app: the point is that the layout really follows the divider.

1. A reading tracker is open in a tab, drawn as a table.
2. Drag the tab to the right side panel. The table becomes a list.
3. Drag the divider narrower, to about 300px. Nothing is taken away: the filters move behind a button.
4. Embed the same app in a note.
5. Drag it back to a tab.
6. Caption: "Build it once, it fits where you put it".

It needs a throwaway vault with made-up books and a screen capture by hand. `packages/demos` has no recorder for the real app.

## 4. `widget`: a widget made in Helenite

1. A tab holds a habit tracker.
2. Type: "Give me a small widget of today's habits for the side panel".
3. The agent adds a second view to `app.md` (a code card).
4. The widget appears in the side panel, Small size: "2 of 3 done".
5. A `helenite-app` block in a daily note shows the Medium size.
6. A click on the widget opens the full tracker.
7. The accent changes to orange. Tab, side panel and note change together.

It does not show a dashboard you arrange or an "Add widget" list. [Designing for panes](../dev/panes.md#widgets) lists both as not possible yet.

## 5. `theme`: your own colour

1. A workspace with a note, a task list, links and a primary button.
2. Type: "Make the accent colour violet".
3. A code card shows the snippet:

   ```css
   .theme-light { --accent-h: 262; --accent-s: 60%; --accent-l: 55%; }
   .theme-dark  { --accent-h: 262; --accent-s: 70%; --accent-l: 70%; }
   ```

4. The snippet is switched on in **Settings**, **This project**, **Appearance**. Buttons, links and checkboxes turn violet.
5. The number changes twice more: teal, then rose.
6. Caption: "Three numbers, any colour".

Helenite has no accent colour picker, so the video shows a snippet and not a swatch.

## What `packages/demos` needs first

| Needed | For |
| --- | --- |
| A step that sets the accent on the demo's window. It must set `--color-accent` and what derives from it too, because setting only `--accent-h` on the window changes nothing | `theme`, `widget`, `webapp` |
| New item kinds: a side panel, a widget, a browser frame, a settings toggle | `plugin`, `widget`, `webapp`, `theme` |
| The side panel kept below 480px, where the side column goes today | `plugin`, `widget` |

`pnpm --filter @helenite/demos record` then writes the light and dark `.webm` files, as for the four demos there now.
