# Starlight comparison build

For comparison only (HELENITEEX-54, part of HELENITEEX-49). The same words as the Helenite Docs app, the pages in [`docs/site`](../../docs/site), drawn by [Astro Starlight](https://starlight.astro.build) instead of our `app-docs` renderer ([`packages/helenite-docs-app`](../helenite-docs-app/README.md)). It is a website only: not a vault app, not in any release, and never published. Delete this folder once a renderer is picked.

## Run it

```
pnpm install                                              # once, from helenite-extras
pnpm --filter @helenite/docs-starlight compare            # dev server at http://localhost:4321, reloads when a page in docs/site is saved
pnpm --filter @helenite/docs-starlight compare:build      # the static site in dist/, then a check that every page in docs.json is there
pnpm --filter @helenite/docs-starlight compare:preview    # serve dist/ (search works here, not in the dev server)
```

Needs Node 22.23 or later. The scripts are named `compare`, so the root `pnpm build`, `pnpm test` and `pnpm typecheck` never run Astro. `test/docs-starlight.test.mjs` in the repository root tests the converter alone.

To compare side by side, open the Helenite Docs app in Helenite and this build in a browser, on the same page.

## How it reads docs/site

Nothing in `docs/site` is edited. Each run converts it into git-ignored folders here (`scripts/convert.mjs`, an Astro integration; the rules are in `scripts/lib.mjs`):

| Mintlify | Starlight |
| --- | --- |
| `docs.json` tabs | Top-level sidebar groups, the first open and the others folded. Starlight has no section tabs |
| `docs.json` groups, nested groups, pages | Sidebar groups, nested groups, links |
| `colors.primary` | The accent colour of both themes |
| `<Note>`, `<Tip>`, `<Warning>` | `Aside` (note, tip, caution) |
| `<Card href>` in `<CardGroup>` | `LinkCard` in `CardGrid`; `cols` is not used, the grid is two columns wide and one narrow |
| `<Steps>` and `<Step title>` | `Steps` over an ordered list |
| `<Tabs>` and `<Tab title>` | `Tabs` and `TabItem` |
| `<Frame caption>` | A bordered figure of our own (`src/styles/mintlify.css`) |
| `<Demo name>` | A placeholder: the demos are drawn with Helenite's design system, which is not loaded here |
| A code block's title (` ```yaml app.md `) | Expressive Code's `title="app.md"` |
| A link to `/write/index` | `/write/`, where Starlight serves it |

## How it differs from ours

| | Our renderer (`app-docs`) | Starlight |
| --- | --- | --- |
| Where it runs | A vault app inside Helenite, and a web export | A website only |
| Search | Our own index built into `view.js`, ranked title, heading, text, in `ui.omnibox`. Works offline in the app | Pagefind, built in: full text with excerpts, in a dialog (Cmd or Ctrl K). Only in the built site, not in the dev server |
| Layout | Section tabs across the top, contents for the open tab, the page, On this page; breadcrumbs | One sidebar holding all six tabs as groups, the page, On this page. No tabs and no breadcrumbs. Narrow: a menu button and an On this page dropdown |
| Navigation | One app, each page and heading jump a step in the tab's Back and Forward | A page load per page, in the browser's own history |
| Look | Helenite's theme and design-system parts, so it follows the user's theme | Starlight's own light and dark themes, with our accent colour |
| Code blocks | Plain | Syntax colours, titles and a copy button (Expressive Code) |
| Code to keep | The renderer (ours) | The converter and eleven small wrappers, plus Astro and Starlight upgrades |

What is lost with Starlight:

- **The Helenite app.** No sandboxed vault app, no `app.md`, no place in the Apps panel or a release. Docs open in a browser.
- **The theme.** It does not read Helenite's theme variables, so it never matches the user's theme or snippets.
- **Back and Forward.** No `api.view.page`: the tab's Back and Forward buttons do not walk pages or heading jumps.
- **Note embeds.** A page cannot be embedded in a note with a `helenite-app` block, and `helenite://` links do nothing.
- **Demos.** `<Demo>` shows a placeholder, not the animation.
- **One renderer.** Every new project made with `create-helenite --template app-docs` uses ours, so Starlight would be a second renderer for the same words.

What is gained: search with excerpts, coloured code with a copy button, Previous and Next, and a layout and accessibility that someone else maintains.
