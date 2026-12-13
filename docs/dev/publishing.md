# Publishing

The [Community Hub](https://0snug0.github.io/helenite-extras/) lists plugins, vault apps and themes, and shows what each one asks for. A listing is one file, `registry/<id>.json` in [helenite-extras](https://github.com/0snug0/helenite-extras), added by pull request. Sharing without listing means sharing the folder (below). The packages a project builds on (`@helenite/types`, `ui`, `ui-kit`, `connectors` and `create-helenite`) are on npm, published by every helenite-extras release.

## Before you submit

- Publish a GitHub release of your repository with the files attached: `manifest.json` and `main.js` (and `styles.css`) for a plugin, `manifest.json` and `theme.css` for a theme, `app.md`, `view.js` and `view.css` for a vault app. The Hub reads the latest release.
- Build the project: the checks read the built files.
- Add a license file, and declare `permissions` for a plugin that needs only a few.

## Submit

In Plugin Studio, open **Publish** and pick the project. It runs the checks, says whether the item is listed, and takes the repository, author, category and screenshot links. **Submit** hands your agent the pull request (it asks you first); **Command** copies the same as a command.

Without Plugin Studio, from the project's parent folder:

```bash
npx -y create-helenite@latest --submit my-plugin --category Productivity
```

It prints the findings, the entry file and a GitHub link that opens a pull request with it. A failed check prints no link. `--repo owner/name` and `--author` default to the folder's `origin` remote, and `--screenshot <https link>` may be given more than once.

The categories are Productivity, Writing, Media, Developer tools, Appearance and Integrations. The pull request runs the same checks.

## Update a listing

A new version needs no pull request: publish a GitHub release and the Hub picks it up overnight. To change the listing itself (author, category, screenshots, repository), use **Edit listing** in Publish, or run the command again with only the flags you are changing. It starts from the listed file, so the rest stays. Open the edit link it prints and replace the file's text.

## Retire an item

Open a pull request that adds `"deprecated": true` to `registry/<id>.json`. The item leaves the Hub's list and the plugin browser, and its page says its author no longer offers it.

## A plugin

Share the built `dist/` folder (`main.js`, `manifest.json`, and `styles.css` if you have one), for example as a zip or a release asset in your repository. The person installing it unpacks it into a plugins folder named after the id and restarts Helenite:

- `~/.helenite/.obsidian/plugins/<id>/` for Home, or
- `<vault>/.helenite/plugins/<id>/` for one vault,

then turns it on in Settings, Community plugins.

Before you share it:

- Bump `version` in `manifest.json` (and `package.json`). Helenite shows the version in Settings, and the full-access warning for a plugin without `permissions` comes back once per version.
- Set the `helenite` range to the versions you tested ([plugins.md](./plugins.md#the-helenite-range)). A Helenite outside the range refuses the plugin with a notice instead of loading something that may break.
- Declare `permissions` if the plugin only needs a few, so users see what it asks for ([plugins.md](./plugins.md#permissions)).
- The template's build inlines a source map (`sourcemap: 'inline'` in `build.mjs`). Turn it off for a smaller `main.js` if you prefer.

A plugin that guards its `require('helenite')` ([plugins.md](./plugins.md#running-in-obsidian-too)) is also an Obsidian plugin, and can go through Obsidian's own community plugin process.

## A theme

Share the theme's folder (`manifest.json` and `theme.css`). It installs into `~/.helenite/.obsidian/themes/<Theme name>/` or `<vault>/.helenite/themes/<Theme name>/`, and in Obsidian into `<vault>/.obsidian/themes/<Theme name>/`. The folder's name is what Settings, Appearance lists.

## A vault app

Share the app's folder (`app.md`, `view.js`, `view.css`, `ui-kit.js` and anything else it imports; an app built with Vite shares `app.md` and its `build/`, where the kit is already bundled into `view.js`). It installs into `<vault>/Apps/<Name>/`. The user approves its permissions when it first opens, so declare only what it uses.

## The scaffolder without npm

- From a checkout: `node packages/create-helenite/bin.mjs`. It copies what a project needs (the types, or the ui-kit bundle) into the project, so the project builds on its own afterwards.
- To give someone the scaffolder without a checkout, pack it: `pnpm --dir packages/create-helenite pack`. Packing first saves the types, the ui-kit bundle and the registry's checks into the package (`vendor/`), so the tarball works on its own: `npm exec --package=./create-helenite-0.1.0.tgz -- create-helenite my-plugin --template plugin`.
