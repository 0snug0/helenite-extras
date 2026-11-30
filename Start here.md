# Start here

This vault is helenite-extras: Helenite's design system, SDK, developer docs, and the plugins, themes and apps Helenite installs from.

## Apps

Run **Apps: Open app…** from the command palette, or use the apps below. Helenite asks you to allow each one the first time.

- **Design System**: every part live above its code, which you can edit and run, and the theme's tokens ([about](<Apps/Design System/README.md>)).
- **Plugin Studio**: the guides and examples for plugins, vault apps and themes, and a **Create** page that makes a new one.

```helenite-app design-system
```

```helenite-app plugin-studio
```

## Docs

- [Developer guide](docs/dev/README.md), starting with [Hello world in 5 minutes](docs/dev/getting-started.md)
- [Vault apps](docs/dev/vault-apps.md), [plugins](docs/dev/plugins.md) and [themes](docs/dev/themes.md)
- [Design-system reference](docs/design-system/README.md)
- [This repository](README.md): what is in it, and how to build and test it

## Make something

Run `pnpm install` in this folder once. Then fill in Plugin Studio's **Create** page, which hands the work to your agent or shows the command to copy:

```helenite-app plugin-studio page=create height=520
```

Or run the scaffolder yourself:

```
node packages/create-helenite/bin.mjs <dir> --template plugin|theme|app
```
