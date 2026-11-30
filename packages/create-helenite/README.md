# create-helenite

Scaffolds a Helenite plugin, theme, vault app or multi-page vault app, and imports an Obsidian vault (below). Private: it is not on npm, so run it from a helenite-extras checkout (or `extras/` in the app).

```
node packages/create-helenite/bin.mjs <dir> --template plugin|theme|app|app-pages|app-vite [--name "My thing"] [--id my-thing] [--description "What it does"] [--framework preact] [--style tailwind] [--design-system modern]
```

| Template | Writes |
| --- | --- |
| `plugin` | `manifest.json` (with a `helenite` range), `src/main.ts` (a command, a ribbon icon opening a `ui.form`, a settings tab with a section, a toggle and a sub-page holding a `ui.table`), `src/settings.ts`, a vitest test, `build.mjs` (esbuild; `obsidian` and `helenite` external), `tsconfig.json`, and `types/helenite.d.ts` (the `@helenite/types` file, built fresh from this checkout). |
| `theme` | `manifest.json` and `theme.css`: Obsidian and `--hel-*` variables for light and dark, and the public classes. |
| `app` | `app.md` (`theme: inherit`), `view.js` using `@helenite/ui-kit`, `view.css`, and `ui-kit.js` (the kit, bundled from this checkout). |
| `app-pages` | A vault app with pages: `app.md` (one optional secret declared, no `required`), `view.js` (the page list), `view.css` (spacing tokens), `pages/home` and `pages/about` (`ctx.go`, `ctx.params`, `ctx.onParams`, a setup state), `ui-kit.js`, and `router.js` plus `shell.js`, copied at scaffold time from `templates/movie-tv/Apps/Media` (the one source of the shell; do not edit the copies). |
| `app-vite` | Spike. A vault app written with a framework and built by Vite into plain `view.js` and `view.css` beside `app.md` (the sandbox, manifest and permissions are unchanged). `--framework preact` (default) or `vanilla`; a framework is an adapter folder under `templates/app-vite/adapters/<name>` (`vite.adapter.mjs`, `src/main.*`, `src/helenite/` with `defineApp` and the data bindings) over the shared `base/` (manifest, `vite.config.mjs`, and `src/helenite/core.js`, the framework-free `createNotes(api)` query/cache/update layer). Preact's `useNotes({ from, where, filter, sort, limit })` and `useNote(path)` read the user's markdown notes through `api.notes`. Build with `npm install && npm run build`. Two more pluggable layers sit over the adapter, chosen by `--style` (a CSS framework: `tailwind`, mapped to the theme's variables with no preflight) and `--design-system` (components and tokens: `modern`, with Button, Card, Badge, Input, Tabs, Stat, List and EmptyState for Preact and vanilla); both default to `none`. Every `app-vite` app is responsive by default: `.app` is a size container, `.app-grid` and the design system's `Grid` reflow into as many columns as fit, and narrow panes tighten spacing and scroll tabs. `node packages/create-helenite/bin.mjs --list` shows what exists. |

It refuses a folder that is not empty and an invalid id or name, and prints the next steps. `--id` defaults to the name in lowercase with hyphens, or to the folder's name (a theme has none). `--description` goes into the plugin's manifest, the app's `app.md` or the theme's README.

Templates are in `templates/<template>/`. `{{id}}` and (plugin) `{{helenite}}` are filled in, and the name as `{{name}}` (prose and line comments only), `{{nameJs}}` (a JS/TS string literal), `{{nameJson}}` (a JSON string), `{{nameYaml}}` (a YAML double-quoted scalar) and `{{nameCss}}` (inside a CSS comment). Names may hold quotes, backslashes and any Unicode, but no slash, line break or control character, and may not start with a dot; `gitignore` is renamed to `.gitignore` (npm pack drops files named `.gitignore`).

`pnpm pack` runs `vendor.mjs` first, which saves the types, the ui-kit bundle and the shell files in `vendor/`, so the tarball also works away from a checkout.

Guide: [docs/dev](../../docs/dev/README.md). Tests: `plugins/core-build/test/create-helenite.test.ts`.

## Importing an Obsidian vault

```
node packages/create-helenite/bin.mjs --import-obsidian <source> <dest> [--rules rules.json] [--apply] [--force]
```

Copies an Obsidian vault into a new Helenite vault, leaving out the clutter and tidying frontmatter. It never writes to `<source>`, and refuses a `<dest>` inside it.

- **Dry run** (the default): writes only `<dest>/Import report.md`, which lists the totals, the files skipped (by rule), remapped, the frontmatter changes, the link rewrites, the links it cannot resolve, collisions (two files landing on one path, compared without case: the first is kept) and the Obsidian community plugins found, with whether each is enabled.
- **`--apply`**: copies the files. Notes get their frontmatter normalized and their links rewritten; every other file is copied byte for byte (with its modified time). It refuses a `<dest>` holding anything but `Import report.md` unless `--force`, and writes the report too.

Links are resolved as Obsidian does (a full path with or without `.md`, else a unique name, case-insensitive). A wikilink or embed (`[[path|alias]]`, `![[path#heading]]`, `[[path#^block]]`) or a relative markdown link is rewritten only when it would find another file, or none, after the import, keeping its heading, block and alias. A bare name that still finds its note stays as it is. Links in code are left alone.

### Rules

`--rules rules.json` is merged over the built-in defaults: arrays concatenate, objects merge key by key, and a `true`/`false` replaces the default.

```json
{
  "skip": ["Archive/**"],
  "skipEmpty": true,
  "skipNames": ["Untitled*.md", "Untitled*.base"],
  "remap": [{ "match": "^Notes/(\\d{4})-(\\d{2})-\\d{2} (.*)$", "to": "Meetings/$1/$2/$3" }],
  "frontmatter": {
    "keyAliases": { "type": "Type" },
    "unquote": true,
    "valueAliases": { "Type": { "interview": "Interview" } },
    "dropKeys": []
  }
}
```

| Rule | What it does |
| --- | --- |
| `skip` | Globs over the vault-relative path: `**` spans folders (`**/` also matches none), `*` and `?` stay within one, `[0-9]` is a class. A `folder/**` glob skips the folder without reading it. Defaults: `.obsidian/**`, `.trash/**`, `.git/**`, `**/.DS_Store`, `**/*.bak`, `**/*.bak.*`, `**/*.bak[0-9]*.*`, `.smart-env/**`, `.makemd/**`, `**/.space/**`, `**/.omc/**`, `.claude/**`, `.claudian/**`, `.obsidian-backup*/**`, `**/node_modules/**`. |
| `skipEmpty` | Skips notes that are empty or only whitespace (default `true`). |
| `skipNames` | Globs over the file name alone (defaults above). |
| `remap` | `{ match, to }` pairs: `match` is a regular expression tested on the vault-relative POSIX path, the first that matches wins, and the path becomes `path.replace(match, to)` (so `$1` is a group). Unmatched files keep their path. |
| `frontmatter.keyAliases` | Renames a top-level key (`type` to `Type`), unless the note already has the new key. |
| `frontmatter.unquote` | `"Email"` becomes `Email` when the plain value reads back as the same string (not `"42"`, `"yes"`, `"2024-01-01"`, `"a: b"` or `"[[Note]]"`), for values and list items (default `true`). |
| `frontmatter.valueAliases` | Per key (after `keyAliases`), replaces a whole value or list item. |
| `frontmatter.dropKeys` | Removes these top-level keys and their nested lines. |

Frontmatter is edited line by line, never re-serialized, so key order, comments and line endings stay as they were. Symlinks are not followed (the report lists them). `.canvas` and `.base` files are copied as they are, so a path inside one that points at a remapped file is not updated. Tests: `test/import-obsidian.test.mjs` (`pnpm --filter create-helenite test`).

## Adding a CSS framework or design system

A layer is a folder under `templates/app-vite/styles/<name>/` (CSS framework) or `templates/app-vite/design-systems/<name>/`, or any folder passed by path (`--design-system ./my-ds`). It holds `layer.json` (`{ name, description, frameworks?, cssImports? }`), `files/` (copied over the project; its `package.json` dependencies merge in), and optionally `frameworks/<adapter>/` (copied for that adapter only, so a design system can ship its components per framework and a starter `App`). `cssImports` (paths under `src/`) become `@import` lines at the top of `src/style.css`. A style layer may replace `vite.style.mjs` (`{ plugins, css }`, merged into the Vite config). Layers apply in order: base, adapter, style, design system. Put design-system CSS in `@layer components` so utilities and the app's own CSS win. Adding a layer needs no change to the scaffolder; add a row to `COMBOS` in `plugins/core-build/test/app-vite.test.ts` to cover it.
