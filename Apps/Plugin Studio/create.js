// What the Create page makes: the checks on the form, the create-helenite command, the brief an agent gets and how to
// open the result. No DOM, so the tests run it in Node. packages/create-helenite is the only scaffolder: this file says
// how to call it and where to put what it writes.

export const KINDS = [
	{ value: "plugin", text: "Plugin" },
	{ value: "app", text: "Vault app" },
	{ value: "theme", text: "Theme" },
];

/** The vault app templates that draw with the design-system parts (create-helenite's `app` and `app-pages`). */
export const APP_TEMPLATES = [
	{ value: "app", text: "One screen" },
	{ value: "app-pages", text: "Several pages, with a nav bar" },
];

/** Where helenite-extras is, from the vault's folder: it is the vault, or the app repository holds it under extras/. */
export const REPOS = [
	{ value: "", text: "This vault" },
	{ value: "extras/", text: "The extras/ folder of this vault" },
];

// create-helenite's own rules (bin.mjs), repeated so the form can say what is wrong before anything runs.
const ID = /^[a-z][a-z0-9-]{1,40}$/;
const BAD_NAME = /[/\u0000-\u001f\u007f\u2028\u2029]|^\./;
/** Ids of the apps helenite-extras ships: a second app with one of them would not load. */
const TAKEN_APPS = ["plugin-studio", "design-system"];

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Control characters never reach a terminal: what is typed here is pasted into one.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/g;
const clean = (s) => String(s ?? "").replace(/\r\n?/g, "\n").replace(CONTROL, " ").trim();
const oneLine = (s) => clean(s).replace(/\s+/g, " ");

/** A word for sh and zsh, quoted. */
export const quote = (s) => `'${String(s).replaceAll("'", "'\\''")}'`;

const among = (list, value) => (list.some((o) => o.value === value) ? value : list[0].value);

/**
 * The form's values, checked. `errors` names the fields that are wrong; `ok` means the command can be shown.
 * `folder` is what create-helenite writes, `installed` (plugins only) is where Helenite loads the build from.
 */
export function project(form = {}) {
	const kind = among(KINDS, form.kind);
	const name = String(form.name ?? "").trim();
	const id = kind === "theme" ? "" : String(form.id ?? "").trim() || slug(name);
	const errors = {};
	if (!name) errors.name = "Enter a name.";
	else if (BAD_NAME.test(name)) errors.name = "Leave out slashes and line breaks, and do not start with a dot.";
	if (kind !== "theme" && (name || String(form.id ?? "").trim())) {
		if (!ID.test(id)) errors.id = String(form.id ?? "").trim() ? "Use 2 to 41 lowercase letters, digits and hyphens, starting with a letter." : "The name makes no id: enter one (lowercase letters, digits and hyphens, starting with a letter).";
		else if (kind === "plugin" && id.startsWith("core-")) errors.id = "Helenite keeps ids that start with core- for its own plugins.";
		else if (kind === "app" && TAKEN_APPS.includes(id)) errors.id = `An app with the id ${id} ships with helenite-extras. Pick another.`;
	}
	const folder = kind === "app" ? `Apps/${name}` : kind === "theme" ? `.helenite/themes/${name}` : `Projects/${id}`;
	return {
		kind, name, id, errors, folder,
		installed: kind === "plugin" ? `.helenite/plugins/${id}` : null,
		description: clean(form.description),
		template: kind === "app" ? among(APP_TEMPLATES, form.template) : kind,
		repo: among(REPOS, form.repo),
		ok: Object.keys(errors).length === 0,
	};
}

/** Installs the packages create-helenite needs, in a helenite-extras vault (the app repository has them already). */
const needsInstall = (p) => p.repo === "" && p.kind !== "theme";

/** Runs create-helenite from the vault's folder. It refuses a folder that holds anything. */
export function scaffoldCommand(p) {
	const flags = [`--template ${p.template}`, `--name ${quote(p.name)}`];
	if (p.id) flags.push(`--id ${p.id}`);
	if (p.description) flags.push(`--description ${quote(oneLine(p.description))}`);
	const run = `node ${p.repo}packages/create-helenite/bin.mjs ${quote(p.folder)} ${flags.join(" ")}`;
	return needsInstall(p) ? `pnpm install &&\n${run}` : run;
}

const build = (p) => `(cd ${quote(p.folder)} && npm install && npm run build)`;
// The last mkdir has no -p: it fails, and nothing is copied, when a plugin with this id is there already.
const install = (p) => `mkdir -p .helenite/plugins &&\nmkdir ${quote(p.installed)} &&\ncp ${quote(p.folder)}/dist/* ${quote(`${p.installed}/`)}`;

// Said before anything is downloaded or written, not by the install step's mkdir at the very end.
const notInstalled = (p) => `{ [ ! -e ${quote(p.installed)} ] || { echo ${quote(`${p.installed} is already there`)} >&2; false; }; }`;

/** Everything an author without an agent runs, from the vault's folder, to get something Helenite can load. */
export function command(p) {
	return p.kind === "plugin" ? [notInstalled(p), scaffoldCommand(p), build(p), install(p)].join(" &&\n") : scaffoldCommand(p);
}

/** A plugin's later builds: copy into the folder the first command made. */
export function rebuildCommand(p) {
	return `(cd ${quote(p.folder)} && npm run build) &&\ncp ${quote(p.folder)}/dist/* ${quote(`${p.installed}/`)}`;
}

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
		];
	}
	return [
		`Open Settings, Appearance, and pick ${p.name} under Themes.`,
		"After you edit theme.css, pick another theme and then this one again, or restart.",
	];
}

const NOUN = { plugin: "plugin", app: "vault app", theme: "theme" };
const SKILLS = {
	plugin: "Load the helenite-plugin-creator and helenite-plugins skills.",
	app: "Load the helenite-apps skill.",
	theme: "Read the theme guide first.",
};
const GUIDE = { plugin: "docs/dev/plugins.md", app: "docs/dev/vault-apps.md", theme: "docs/dev/themes.md" };

/** The message an agent session gets. */
export function brief(p) {
	const folders = [p.folder, p.installed].filter(Boolean);
	const parts = {
		plugin: "Draw with the `ui` parts of the `helenite` module before any markup of your own.",
		app: "Draw with the parts of ./ui-kit.js before any markup of your own, and keep Back and Forward working.",
		theme: "Style it by overriding variables and the public hel- classes: colours belong in the theme's variables.",
	}[p.kind];
	const finish = {
		plugin: `Build it and install the build:\n\n\`\`\`sh\n${build(p)} &&\n${install(p)}\n\`\`\`\n\nAfter later changes:\n\n\`\`\`sh\n${rebuildCommand(p)}\n\`\`\`\n\nThen check plugin_logs. If Helenite does not list the plugin yet, tell me to restart it.`,
		app: `Reload the apps (app_reload), open it (app_open ${p.id}), look at it (view_screenshot) and read its logs (plugin_logs).`,
		theme: "Tell me to pick it under Settings, Appearance. Check it in light and in dark.",
	}[p.kind];
	const checked = `node ${p.repo}scripts/design-check.mjs ${quote(p.folder)}`;
	return `Create a Helenite ${NOUN[p.kind]} in this vault, then make it do what is described.

Name: ${p.name}${p.id ? `\nId: ${p.id}` : ""}
Folder: ${p.folder}

What it should do:
${p.description || "Nothing beyond what the template does."}

${SKILLS[p.kind]} Guide: ${p.repo}${GUIDE[p.kind]}.

1. If ${folders.map((f) => `"${f}"`).join(" or ")} already exists, stop and tell me. Never overwrite, move or delete an existing folder.
2. From the vault's folder, scaffold it with create-helenite (do not write the project's files from nothing):

\`\`\`sh
${scaffoldCommand(p)}
\`\`\`

3. Change it to do what is described. ${parts} Do not hard-code a colour, spacing, radius or font where a token exists, do not hand-build a control a part covers, and do not restyle a part with CSS${p.kind === "theme" ? " outside the public classes" : ""}. The parts and tokens are in ${p.repo}docs/design-system/README.md and STYLING.md.
4. ${finish}
5. Run the design-system check and fix its findings:

\`\`\`sh
${checked}
\`\`\``;
}
