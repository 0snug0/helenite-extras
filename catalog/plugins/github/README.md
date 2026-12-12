# github

A GitHub view for Helenite: one `github` view that lists this repository's pull requests and commits and opens each item. The screen is the view's state, so Back and Forward walk list, pull request and commit. It works at any width: in a side panel, or under 400px, it draws compact (short tab labels, one line per row, Facts and Checks folded away, extra buttons behind a menu).

## Install

Copy `dist/` into `<vault>/.helenite/plugins/github/` (or Home's plugins folder), restart Helenite, then turn the plugin on in Settings and allow its permission: `shell`, to run the GitHub CLI.

## Requirements

- The GitHub CLI (`gh`), signed in with `gh auth login`. The plugin uses your login; it stores no token.
- git, for the commit history and the current branch.

## Use

- Ribbon icon, or "Open the GitHub view": the full view with **Pull requests** and **Commits** tabs.
- "Open in right sidebar", or the tab's menu: the same view in the side panel.
- "Open a pull request by number", "Open the pull request of this branch".
- "Refresh the GitHub view".
- The status bar shows the current branch and its pull request; click it to open that pull request.

## Settings

- **Repository folder**: the git repository. Empty uses this vault's folder.
- **GitHub CLI**: the `gh` command or its full path.
- **Pull requests to show**: open, closed, merged or all; **Pull request limit** and **Commit limit** (1 to 100).
- **Show the branch and its pull request** in the status bar.

## Develop

```sh
npm install
npm run build      # dist/main.js and dist/manifest.json
npm test
npm run typecheck
npm run check:size
```

Source is in `src/`: `parse.ts` (pure parsing, tested), `gh.ts` (runs `gh` and `git`), `nav.ts` (view state, `openGithub`), `store.ts` (shared cache), `view/` (the view, toolbar), `screens/` (lists, item detail), `settings-tab.ts`, `main.ts`.
