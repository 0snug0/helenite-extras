// The commands the Create page shows: create-helenite, run from the vault's folder, then whatever makes the result
// loadable (a plugin's build and install, an app-vite build). No DOM, so the tests run them in a throwaway vault.
import { oneLine, quote } from "./model.js";

/** Installs the packages create-helenite needs, in a helenite-extras vault (the app repository has them already). */
const needsInstall = (p) => p.repo === "" && p.kind !== "theme";

/** An app-vite project's folder, outside the vault: double quotes, so the shell expands $HOME (the id is checked). */
export const sourceDir = (p) => `"${p.source}"`;

/** Runs create-helenite from the vault's folder. It refuses a folder that holds anything. */
export function scaffoldCommand(p) {
	const flags = [`--template ${p.template}`, `--name ${quote(p.name)}`];
	if (p.id) flags.push(`--id ${p.id}`);
	if (p.description) flags.push(`--description ${quote(oneLine(p.description))}`);
	if (p.source) flags.push(`--app-dir ${quote(p.folder)}`);
	const run = `node ${p.repo}packages/create-helenite/bin.mjs ${p.source ? sourceDir(p) : quote(p.folder)} ${flags.join(" ")}`;
	return needsInstall(p) ? `pnpm install &&\n${run}` : run;
}

const build = (p) => `(cd ${quote(p.folder)} && npm install && npm run build)`;
// The last mkdir has no -p: it fails, and nothing is copied, when a plugin with this id is there already.
const install = (p) => `mkdir -p .helenite/plugins &&\nmkdir ${quote(p.installed)} &&\ncp ${quote(p.folder)}/dist/* ${quote(`${p.installed}/`)}`;
/** Said before anything is downloaded or written. */
const notThere = (path) => `{ [ ! -e ${quote(path)} ] || { echo ${quote(`${path} is already there`)} >&2; false; }; }`;

/** An app-vite build: Vite writes view.js, view.css and app.md into the app's folder in the vault. */
export const appBuild = (p) => `(cd ${sourceDir(p)} && npm install && npm run build)`;

/** Everything an author without an agent runs, from the vault's folder, to get something Helenite can load. */
export function command(p) {
	if (p.kind === "plugin") return [notThere(p.installed), scaffoldCommand(p), build(p), install(p)].join(" &&\n");
	// create-helenite checks the source folder; --app-dir would write app.md into an app that is there already.
	if (p.source) return [notThere(p.folder), scaffoldCommand(p), appBuild(p)].join(" &&\n");
	return scaffoldCommand(p);
}

/** A plugin's later builds: copy into the folder the first command made. An app-vite app's: build again. */
export function rebuildCommand(p) {
	if (p.source) return `(cd ${sourceDir(p)} && npm run build)`;
	return `(cd ${quote(p.folder)} && npm run build) &&\ncp ${quote(p.folder)}/dist/* ${quote(`${p.installed}/`)}`;
}

/** The first build and install, for the brief (the scaffold step is shown on its own there). */
export const finishCommand = (p) => (p.kind === "plugin" ? `${build(p)} &&\n${install(p)}` : p.source ? appBuild(p) : null);

/** How to open or load what was made. */
export function openSteps(p) {
	if (p.kind === "plugin") {
		return [
			"Restart Helenite: it finds a new plugin folder when it starts.",
			`Open Settings, Community plugins, and switch ${p.name} on for this vault. Helenite asks first, because the new plugin declares no permissions.`,
			`Run “${p.name}: Say hello” from the command palette.`,
		];
	}
	if (p.kind === "app") {
		return [
			`Helenite lists ${p.folder} by itself (run “Apps: Rescan apps” if it does not).`,
			"Open it with the button below or with “Apps: Open app…”, and approve its permissions.",
			...(p.source ? [`Its source is in ${p.source.replace("$HOME", "~")}: edit src/ there and build again; Helenite reloads the open app.`] : []),
		];
	}
	return [
		`Open Settings, Appearance, and pick ${p.name} under Themes.`,
		"After you edit theme.css, pick another theme and then this one again, or restart.",
	];
}
