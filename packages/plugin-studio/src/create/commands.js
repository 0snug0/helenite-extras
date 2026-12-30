// The commands the Create page shows: create-helenite, run from the vault's folder, then whatever makes the result
// loadable (a plugin's build and install, an app-vite build). No DOM, so the tests run them in a throwaway vault.
import { oneLine, quote } from "./model.js";

/** An app-vite project's folder: the app's own folder in the vault, where its src/ and package.json live. */
export const sourceDir = (p) => quote(p.source);

/** What create-helenite is told: the folder, then the flags. */
export function scaffoldArgs(p) {
	const flags = [`--template ${p.template}`, `--name ${quote(p.name)}`];
	// The Vite starter has a database of its own unless the app reads notes.
	if (p.template === "app-vite" && p.notes) flags.push("--data notes");
	if (p.id) flags.push(`--id ${p.id}`);
	if (p.description) flags.push(`--description ${quote(oneLine(p.description))}`);
	return `${quote(p.folder)} ${flags.join(" ")}`;
}

/** Runs create-helenite from the vault's folder, downloading it from npm. It refuses a folder that holds anything. */
export const scaffoldCommand = (p) => `npx -y create-helenite@latest ${scaffoldArgs(p)}`;

const build = (p) => `(cd ${quote(p.folder)} && npm install && npm run build)`;
// The last mkdir has no -p: it fails, and nothing is copied, when a plugin with this id is there already.
const install = (p) => `mkdir -p .helenite/plugins &&\nmkdir ${quote(p.installed)} &&\ncp ${quote(p.folder)}/dist/* ${quote(`${p.installed}/`)}`;
/** Said before anything is downloaded or written. */
const notThere = (path) => `{ [ ! -e ${quote(path)} ] || { echo ${quote(`${path} is already there`)} >&2; false; }; }`;

/** An app-vite build: Vite writes view.js and view.css into build/ in the app's folder (git-ignored). */
export const appBuild = (p) => `(cd ${sourceDir(p)} && npm install && npm run build)`;

/** Everything an author without an agent runs, from the vault's folder, to get something Helenite can load. */
export function command(p) {
	if (p.kind === "plugin") return [notThere(p.installed), scaffoldCommand(p), build(p), install(p)].join(" &&\n");
	// create-helenite refuses a folder that holds anything, so the app's folder must not be there yet.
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
			`Open Settings, Community plugins, and switch ${p.name} on for this project. Helenite asks first, because the new plugin declares no permissions.`,
			`Run “${p.name}: Say hello” from the command palette.`,
		];
	}
	if (p.kind === "app") {
		return [
			`Helenite lists ${p.folder} by itself (run “Apps: Rescan apps” if it does not).`,
			"Open it with the button below or with “Apps: Open app…”, and approve its permissions.",
			...(p.source ? [`Its source is in ${p.source}/src: edit it and press Reload on the app; Helenite builds it.`] : []),
		];
	}
	return [
		`Open Settings, Appearance, and pick ${p.name} under Themes.`,
		"After you edit theme.css, pick another theme and then this one again, or restart.",
	];
}
