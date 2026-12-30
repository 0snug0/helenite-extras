// What the Create form holds and checks: the kinds, the choices each kind asks for, the form's steps and the project it
// describes. No DOM, so the tests run it in Node. packages/create-helenite is the only scaffolder: commands.js says how to
// call it, brief.js what an agent gets. The plugin choices are the rows of the helenite-plugin-creator skill's brief.

export const KINDS = [
	{ value: "idea", text: "Not sure yet", detail: "Describe your idea. Your agent recommends what to make and draws it for you to approve." },
	{ value: "plugin", text: "Plugin", detail: "Runs inside Helenite: views, commands, code blocks, settings. Uses the ui parts of the helenite module." },
	{ value: "app", text: "Project app", detail: "A sandboxed app in this project's Apps folder, with its own data or made from your notes. Built with Vite, drawn with design-system parts or theme variables." },
	{ value: "theme", text: "Theme", detail: "A stylesheet over Helenite's variables and public hel- classes, for light and dark." },
];

/** create-helenite's app templates. Vite and Preact is the default for a new app (the helenite-app-frameworks skill). */
export const APP_TEMPLATES = [
	{ value: "app-vite", text: "Vite and Preact", detail: "Components, state and a route for Back and Forward. The source is in the app's folder; Helenite builds it into build/." },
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
	{ value: "vault", text: "One project", detail: "Tied to this project's notes, folders or apps." },
	{ value: "home", text: "All projects", detail: "A generic capability, with settings that can differ per project." },
];

/** What a plugin adds to Helenite (helenite-plugin-creator, "Surfaces"). The first one picked chooses plugin_scaffold's template. */
export const SURFACES = [
	{ value: "code-block", text: "Code block", detail: "Renders a fenced block in notes.", template: "settings-tab" },
	{ value: "view", text: "View", detail: "A screen of its own.", template: "sidebar-view" },
	{ value: "command", text: "Command", detail: "Runs from the command palette.", template: "command" },
	{ value: "ribbon", text: "Ribbon icon", detail: "A button in the project rail.", template: "ribbon-action" },
	{ value: "status-bar", text: "Status bar item", detail: "A short live readout.", template: "command" },
	{ value: "settings", text: "Settings tab", detail: "Its own page in Settings.", template: "settings-tab" },
	{ value: "modal", text: "Dialog", detail: "A modal it opens.", template: "command" },
];

/**
 * What screens a plugin or app is made for. `placements` is where its view may open, `rule` what the agent builds;
 * `detail` is under the choice and `caption` under its animated preview.
 */
export const SCREENS = [
	{
		value: "reactive", text: "Reactive", tag: "Recommended", detail: "Fits any width: desktop, side bar and phone.",
		caption: "The whole app, rearranged for a desktop tab, the side bar or a phone.", placements: ["tab", "sidebar", "embed"],
		rule: "every screen and action works from about 300px wide up, and it opens in a tab, the side bar or a note. A narrow pane rearranges it and takes nothing away",
	},
	{
		value: "desktop", text: "Desktop only", detail: "Wide windows only. Pick this only if you are sure.",
		caption: "Needs a wide window. In the side bar or on a phone it gets cut off.", placements: ["tab"],
		rule: "designed for 760px and wider, and it opens in a tab only",
	},
	{
		value: "mobile", text: "Mobile only", detail: "Made for phones. Works on desktop, with space around.",
		caption: "Built narrow. Works on desktop too, with empty space around it.", placements: ["tab", "sidebar"],
		rule: "one column designed for a phone, centred on wider screens, and it opens in a tab or the side bar",
	},
];

/** The widget sizes a plugin or app may add (helenite-plugin-creator/widgets.md). */
export const WIDGET_SIZES = [
	{ value: "small", text: "Small", detail: "Just the headline, like a final score.", caption: "One thing at a glance. A click opens the full view." },
	{ value: "medium", text: "Medium", detail: "The headline and one table or chart.", caption: "Adds one table or chart. A click opens the full view." },
	{ value: "large", text: "Large", detail: "Fills the side panel, with tabs.", caption: "Fills the side panel, with tabs. A click opens the full view." },
];

/** The form's steps, in order. Each is a screen of its own, so Back and Forward walk them. */
export function stepsOf(kind) {
	return kind === "theme" || kind === "idea" ? ["kind", "about", "make"] : ["kind", "about", "details", "make"];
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

/** A new form: just an idea, every other choice at its default. */
export function emptyForm() {
	return { kind: "idea", name: "", id: "", description: "", template: "app-vite", audience: "shareable", scope: "vault", surfaces: [], settings: "", screens: "reactive", widgets: [], widgetShows: "", notes: "" };
}

/**
 * The form's values, checked. `errors` names the fields that are wrong; `ok` means the command can be shown.
 * `folder` is what create-helenite writes (an app's folder in the vault), `source`
 * is an app-vite project's folder (the same folder: its source lives in the app's folder), `installed` (plugins only) is where Helenite loads the build from.
 * An idea has only its description: the agent decides the kind, so there is no name, id or folder yet.
 */
export function project(form = {}) {
	const kind = among(KINDS, form.kind);
	const idea = kind === "idea";
	const name = idea ? "" : String(form.name ?? "").trim();
	// A theme and an idea have no id.
	const hasId = !idea && kind !== "theme";
	const id = hasId ? String(form.id ?? "").trim() || slug(name) : "";
	const description = clean(form.description);
	const errors = {};
	if (idea) {
		if (!description) errors.description = "Type your idea first.";
	} else if (!name) errors.name = "Enter a name.";
	else if (BAD_NAME.test(name)) errors.name = "Leave out slashes and line breaks, and do not start with a dot.";
	if (hasId && (name || String(form.id ?? "").trim())) {
		if (!ID.test(id)) errors.id = String(form.id ?? "").trim() ? "Use 2 to 41 lowercase letters, digits and hyphens, starting with a letter." : "The name makes no id: enter one (lowercase letters, digits and hyphens, starting with a letter).";
		else if (kind === "plugin" && id.startsWith("core-")) errors.id = "Helenite keeps ids that start with core- for its own plugins.";
		else if (kind === "app" && TAKEN_APPS.includes(id)) errors.id = `An app with the id ${id} ships with helenite-extras. Pick another.`;
	}
	const template = kind === "app" ? among(APP_TEMPLATES, form.template) : kind;
	const screens = among(SCREENS, form.screens);
	const widgets = hasId ? someOf(WIDGET_SIZES, form.widgets) : [];
	const folder = idea ? null : kind === "app" ? `Apps/${name}` : kind === "theme" ? `.helenite/themes/${name}` : `Projects/${id}`;
	return {
		kind, name, id, errors, folder, template,
		source: template === "app-vite" ? folder : null,
		installed: kind === "plugin" ? `.helenite/plugins/${id}` : null,
		description,
		audience: among(AUDIENCES, form.audience),
		scope: among(SCOPES, form.scope),
		surfaces: someOf(SURFACES, form.surfaces),
		settings: clean(form.settings),
		screens,
		placements: SCREENS.find((s) => s.value === screens).placements,
		widgets,
		widgetShows: widgets.length ? clean(form.widgetShows) : "",
		notes: oneLine(form.notes),
		ok: Object.keys(errors).length === 0,
	};
}

/** The step a project may be shown at: a later step with errors falls back to the step that has the field. */
export function reachable(p, step) {
	const steps = stepsOf(p.kind);
	const at = steps.includes(step) ? step : steps[0];
	if (steps.indexOf(at) <= steps.indexOf("about")) return at;
	if (!p.ok) return "about";
	return at;
}

/** The choice's text, for a summary. */
export const textOf = (list, value) => list.find((o) => o.value === value)?.text ?? value;
