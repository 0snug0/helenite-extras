---
helenite-app: 1
id: plugin-studio
name: "Plugin Studio"
version: 0.3.0
description: "Guides, copyable examples, a form that makes a new Helenite plugin, project app or theme, publishing to the Community Hub, and a design-system check that reads your projects' code (CSS, JavaScript, TypeScript, manifests), linked to the Design System app."
theme: inherit
# Create hands its brief to your agent session (api.agent.ask). The app writes nothing in the vault.
agent: true
# Check and Publish read a project's sources and manifests (Publish its license too). No note is read but an app's app.md.
vault:
  read: ["**/app.md", "**/manifest.json", "**/*.{css,js,mjs,ts,tsx,jsx}", "**/*.config.{cjs,mts,cts}", "**/LICENSE*", "**/package.json"]
# Publish reads the Community Hub's list (index.json) to say whether a project is listed.
net: ["https://0snug0.github.io"]
views:
  - id: main
    title: "Plugin Studio"
    icon: hammer
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# Plugin Studio

Guides and examples for building plugins, vault apps and themes with the Helenite design system.

- **Guides**: the developer guide (`docs/dev`) and the design-system reference, a card per section. Each section names the parts it uses; a part's button opens it in the Design System app.
- **Examples**: every snippet in those docs that uses a part or a token, for plugins, vault apps or themes, with a Copy button. A part's plugin example is also shown as a vault app, importing the part from the app's `ui-kit.js`.
- **Create**: a form, in steps, for something new. **Not sure yet** (picked to start with) asks only for your idea in a box: your agent recommends whether to make a plugin, a vault app or a theme, draws it, and builds it once you approve. Pick a plugin, vault app or theme yourself and it asks its name and purpose, then the details its kind needs (for a plugin, the rows of the helenite-plugin-creator brief: who it is for, where it runs, what it adds, its settings; for an app, how it is built and where it shows). The last step has two buttons: **Quick Create** hands your agent session the brief to start now, and **+ Work Queue** files it as an initiative that is designed and built in the background. Without an agent, copy the command and run it in the vault's folder. It uses `create-helenite`, which never writes into a folder that holds anything; nothing here needs a copy of helenite-extras. Apps go to `Apps/<Name>` (a Vite and Preact app keeps its source in that folder, `src/`, and Helenite builds it into `build/` on Reload), themes to `.helenite/themes/<Name>`, plugin projects to `Projects/<id>` with their build in `.helenite/plugins/<id>`.
- **Check**: where a project drifts from the design system, file by file and line by line: hard-coded colours, spacing, radii and fonts, controls built by hand, CSS that restyles a part, unknown `hel-` names, and a theme's own mistakes. Each finding says what to use instead and opens it in the Design System app. It reads the apps in `Apps/`, the projects in `Projects/`, `catalog/plugins/` and `templates/`, here and under `extras/`. The same check runs from a terminal: `node scripts/design-check.mjs <folder>` (see the design-system guide).
- **Publish**: a project's listing on the [Community Hub](https://0snug0.github.io/helenite-extras/). It runs the registry's checks on the files a release would hold, says whether the item is listed, newer than its listing or retired, and takes the repository, author, category and screenshot links. **Submit** hands your agent the brief (it asks you before it opens the pull request); **Command** copies `create-helenite --submit`, which runs the same checks. A project under `catalog/` or `templates/` of helenite-extras is listed by folder.

Every page, guide, kind of example, step of the form, checked or published project and listing form is a screen of its own: the tab's Back and Forward buttons walk them.

This folder is a build: the source is `packages/plugin-studio` in helenite-extras (Preact, built by Vite with `@helenite/ui-kit`), and `pnpm --filter @helenite/plugin-studio build` writes `view.js`, `view.css` and this `app.md`. The text is not copied by hand: the guides are generated from the docs by `scripts/plugin-studio-docs.mjs`, and a test fails while they or the build are stale. The app asks to read manifests and code files (`.css`, `.js`, `.mjs`, `.ts`, `.tsx`, `.jsx`, `package.json` and `LICENSE` files) for Check and Publish, with no note besides each `app.md`, to reach `https://0snug0.github.io` (the Hub's list, for Publish) and to message your agent (for Create and Publish). It writes nothing, holds no secret, cannot read `.helenite/` (so installed themes are checked from a terminal), and draws only with `@helenite/ui-kit` parts.

Link to a page from a note:

```helenite-app plugin-studio page=examples kind=theme
```

```helenite-app plugin-studio page=create kind=app
```

```helenite-app plugin-studio page=create kind=plugin step=details
```

```helenite-app plugin-studio page=check project=apps-plugin-studio
```

```helenite-app plugin-studio page=publish project=apps-plugin-studio
```

```helenite-app plugin-studio page=guides guide=vault-apps section=the-capability-api
```
