# github

A GitHub view for Helenite. The sidebar lists this repository's pull requests and commits. Clicking one opens its details in the main pane, where Back and Forward move between items.

## Install

Copy `dist/` into `<vault>/.helenite/plugins/github/` (or Home's plugins folder), restart Helenite, then turn the plugin on in Settings and allow its permission: `shell`, to run the GitHub CLI.

## Requirements

- The GitHub CLI (`gh`), signed in with `gh auth login`. The plugin uses your login; it stores no token.
- git, for the commit history and the current branch.

## Use

- Ribbon icon, or "Open the GitHub sidebar": the sidebar with **Pull requests** and **Commits** tabs.
- "Open a pull request by number", "Open the pull request of this branch".
- "Refresh the GitHub sidebar".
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

Source is in `src/`: `parse.ts` (pure parsing, tested), `gh.ts` (runs `gh` and `git`), `sidebar-view.ts`, `detail-view.ts`, `settings-tab.ts`, `main.ts`.
