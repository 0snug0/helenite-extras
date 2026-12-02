// What the Create form holds and checks: the kinds, the choices each kind asks for, the form's steps and the project it
// describes. No DOM, so the tests run it in Node. packages/create-helenite is the only scaffolder: commands.js says how to
// call it, brief.js what an agent gets. The plugin choices are the rows of the helenite-plugin-creator skill's brief.

export const KINDS = [
	{ value: "plugin", text: "Plugin", detail: "Runs inside Helenite: views, commands, code blocks, settings. Uses the ui parts of the helenite module." },
	{ value: "app", text: "Vault app", detail: "A sandboxed app in this vault's Apps folder, made from your notes. Built with Vite, drawn with design-system parts or theme variables." },
	{ value: "theme", text: "Theme", detail: "A stylesheet over Helenite's variables and public hel- classes, for light and dark." },
];

/** create-helenite's app templates. Vite and Preact is the default for a new app (the helenite-app-frameworks skill). */
export const APP_TEMPLATES = [
	{ value: "app-vite", text: "Vite and Preact", detail: "Components, state and a route for Back and Forward. The source lives outside the vault; the build writes the app." },
	{ value: "app", text: "One screen", detail: "A single page of design-system parts (ui-kit.js), no build step." },
	{ value: "app-pages", text: "Several pages", detail: "A nav bar and one page per tab, drawn with design-system parts, no build step." },
];

/** Who a plugin is for: how much care the build gets (helenite-plugin-creator, "Audience"). */
export const AUDIENCES = [
	{ value: "shareable", text: "Shareable", detail: "A TypeScript project: edge cases, honest permissions, settings for every option, a README and a test." },
	{ value: "just-me", text: "Just me", detail: "A single main.js in the plugins folder: the happy path, Helenite only." },
];

/** Where a plugin is installed (helenite-plugin-creator, "Scope"). */
export const SCOPES = [
	{ value: "vault", text: "This vault", detail: "Tied to this vault's notes, folders or apps." },
	{ value: "home", text: "Home (every vault)", detail: "A generic capability, with settings that can differ per vault." },
];

/** What a plugin adds to Helenite (helenite-plugin-creator, "Surfaces"). The first one picked chooses plugin_scaffold's template. */
export const SURFACES = [
	{ value: "code-block", text: "Code block", detail: "Renders a fenced block in notes.", template: "settings-tab" },
	{ value: "view", text: "Sidebar view", detail: "A pane of its own, in a tab or a side panel.", template: "sidebar-view" },
	{ value: "command", text: "Command", detail: "Runs from the command palette.", template: "command" },
	{ value: "ribbon", text: "Ribbon icon", detail: "A button in the vault rail.", template: "ribbon-action" },
	{ value: "status-bar", text: "Status bar item", detail: "A short live readout.", template: "command" },
	{ value: "settings", text: "Settings tab", detail: "Its own page in Settings.", template: "settings-tab" },
	{ value: "modal", text: "Dialog", detail: "A modal it opens.", template: "command" },
];

/** Where a vault app may show (the view's `placement`). */
export const PLACEMENTS = [
	{ value: "tab", text: "A tab" },
	{ value: "sidebar", text: "A side panel" },
	{ value: "embed", text: "Embedded in a note" },
];

/** Where helenite-extras is, from the vault's folder: it is the vault, or the app repository holds it under extras/. */
export const REPOS = [
	{ value: "", text: "This vault" },
	{ value: "extras/", text: "The extras/ folder of this vault" },
];

/** The form's steps, in order. Each is a screen of its own, so Back and Forward walk them. */
export function stepsOf(kind) {
	return kind === "theme" ? ["kind", "about", "make"] : ["kind", "about", "details", "make"];
}
export const STEP_TITLES = { kind: "What to make", about: "Name and purpose", details: "Details", make: "Make it" };

// create-helenite's own rules (bin.mjs), repeated so the form can say what is wrong before anything runs.
const ID = /^[a-z][a-z0-9-]{1,40}$/;
const BAD_NAME = /[/\u0000-\u001f\u007f\u2028\u2029]|^\./;
/** Ids of the apps helenite-extras ships: a second app with one of them would not load. */
const TAKEN_APPS = ["plugin-studio", "design-system"];

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Control characters never reach a terminal: what is typed here is pasted into one.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/g;
export const clean = (s) => String(s ?? "").replace(/\r\n?/g, "\n").replace(CONTROL, " ").trim();
export const oneLine = (s) => clean(s).replace(/\s+/g, " ");

/** A word for sh and zsh, quoted. */
export const quote = (s) => `'${String(s).replaceAll("'", "'\\''")}'`;

const among = (list, value) => (list.some((o) => o.value === value) ? value : list[0].value);
const someOf = (list, values) => (Array.isArray(values) ? list.map((o) => o.value).filter((v) => values.includes(v)) : []);

/** A new form: a plugin, every choice at its default. */
export function emptyForm() {
	return { kind: "plugin", name: "", id: "", description: "", template: "app-vite", repo: "", audience: "shareable", scope: "vault", surfaces: [], settings: "", placements: ["tab", "sidebar", "embed"], notes: "" };
}

/**
 * The form's values, checked. `errors` names the fields that are wrong; `ok` means the command can be shown.
 * `folder` is what create-helenite writes (an app's folder in the vault, even when its source lives elsewhere), `source`
 * is an app-vite project's folder outside the vault, `installed` (plugins only) is where Helenite loads the build from.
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
	const template = kind === "app" ? among(APP_TEMPLATES, form.template) : kind;
	const placements = someOf(PLACEMENTS, form.placements ?? emptyForm().placements);
	if (kind === "app" && !placements.length) errors.placements = "Pick at least one place for the app to show.";
	const folder = kind === "app" ? `Apps/${name}` : kind === "theme" ? `.helenite/themes/${name}` : `Projects/${id}`;
	return {
		kind, name, id, errors, folder, template,
		source: template === "app-vite" ? `$HOME/.helenite-app-src/${id}` : null,
		installed: kind === "plugin" ? `.helenite/plugins/${id}` : null,
		description: clean(form.description),
		repo: among(REPOS, form.repo),
		audience: among(AUDIENCES, form.audience),
		scope: among(SCOPES, form.scope),
		surfaces: someOf(SURFACES, form.surfaces),
		settings: clean(form.settings),
		placements,
		notes: oneLine(form.notes),
		ok: Object.keys(errors).length === 0,
	};
}

/** The step a project may be shown at: a later step with errors falls back to the step that has the field. */
export function reachable(p, step) {
	const steps = stepsOf(p.kind);
	const at = steps.includes(step) ? step : steps[0];
	if (steps.indexOf(at) <= steps.indexOf("about")) return at;
	if (p.errors.name || p.errors.id) return "about";
	if (at === "make" && p.errors.placements) return "details";
	return at;
}

/** The choice's text, for a summary. */
export const textOf = (list, value) => list.find((o) => o.value === value)?.text ?? value;
