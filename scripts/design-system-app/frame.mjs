// How the Settings gallery's demos become the Design System app's: what an app frame cannot draw is left out, the host
// draws modals, menus and notices (so there is no `app` argument), and ui-kit's own parts get demos of their own.

/** Gallery demos with no counterpart in a frame: plugin-only parts and Obsidian classes. `plugin-only` explains them.
 * `drawer` is drawn in a frame by the app's own demo below, which needs no `page`. */
export const PLUGIN_ONLY = ["settings", "settings-cards", "dialogs", "suggesters", "markdown-field", "drawer"];

/** Demos drawn in a wrapping row (buttons, badges and the like). */
export const ROWS = new Set([
	"buttons", "actions", "segmented", "project-filter", "menus", "modals", "badges", "notices", "status", "avatars", "swatches", "figures",
	"armed-sticky", "frame-dialog", "popovers", "copy-text", "secret-prompt",
]);

/** Demos only the app has, each `demos/<id>.js`, placed after the gallery section `after` (`null`: at the end). */
export const APP_DEMOS = [
	{ id: "copy-text", title: "Copy to clipboard", after: "actions" },
	{ id: "project-filter", title: "Project filter", after: "segmented" },
	{ id: "secret-prompt", title: "Secret prompt", after: "modals" },
	{ id: "badges", title: "Badges and status dots", after: "states" },
	{ id: "qr-code", title: "QR code", after: "swatches" },
	{ id: "loading-line", title: "Loading line", after: "states" },
	{ id: "pane-context", title: "Pane context", after: "responsive" },
	{ id: "watch-format", title: "Width formats", after: "responsive" },
	{ id: "drawer", title: "Drawer", after: "master-detail" },
	{ id: "toc-groups", title: "Contents with groups", after: "toc" },
	{ id: "breadcrumbs", title: "Breadcrumbs", after: "toc" },
	{ id: "diff", title: "Added and removed lines", after: "code-block" },
	{ id: "artwork", title: "Artwork", after: "media" },
	{ id: "frame-dialog", title: "Frame dialog", after: "armed-sticky" },
	{ id: "card-grid", title: "Card grid", after: null },
	{ id: "poster-row", title: "Poster row", after: null },
	{ id: "picker", title: "Picker", after: null },
	{ id: "calendar-strip", title: "Calendar strip", after: null },
	{ id: "plugin-only", title: "Plugin-only parts", after: null },
];

/**
 * Gallery demos written anew for a frame, each `demos/<id>.js`. `sha1` is that of the gallery code it was written from:
 * when the gallery's demo changes, the generator stops until the app's is brought up to date and the hash with it.
 */
export const REWRITTEN = {
	"pane-header": { sha1: "8ec6ee08b00fc57069a346edf98556ae5cc25b9c" },
};

/** Applied to every gallery demo: a frame's overlays take the gallery's options without `app`. */
export const everywhere = (code) => code.replace(/\bui\.(confirm|prompt|choose|form)\(app, /g, "ui.$1(");

/**
 * Small changes to one demo, each `[text in the gallery's code, text in the app's]`, applied after `everywhere`. The
 * rest of the demo follows the gallery by itself. A text that is no longer in the gallery stops the generator.
 */
export const EDITS = {
	actions: [
		[
			"  ui.action(el, id, { onClick: () => {}, app, subject: 'Example' }); // delete and remove ask first, naming the subject",
			"  // delete and remove ask first in a host confirm, naming the subject (\"Delete Example? This cannot be undone.\")\n  ui.action(el, id, { onClick: () => ui.notice(id), subject: 'Example' });",
		],
		[
			"ui.action(el, 'reset', { onClick: () => {}, variant: 'icon' });",
			"ui.action(el, 'reset', { onClick: () => {}, variant: 'icon', label: 'Reset hotkey' });",
		],
	],
	menus: [
		["icon: 'pencil', onClick: () => {} }", "icon: 'pencil', onClick: () => ui.notice('Rename') }"],
		["icon: 'copy', onClick: () => {} }", "icon: 'copy', onClick: () => ui.notice('Duplicate') }"],
		// The host's menu draws no check marks or tooltips.
		["  { title: 'Pinned', checked: true, tooltip: 'Kept at the top', onClick: () => {} },\n", ""],
		["danger: true, onClick: () => {} }", "danger: true, onClick: () => ui.notice('Delete') }"],
		[
			"ui.button(el, { text: 'Open menu', onClick: (e) => ui.menu(items(), e) });\nui.moreButton(el, items);",
			"// the host draws the menu, at a point inside the app\nui.button(el, { text: 'Open menu', onClick: (e) => ui.menu(items(), { x: e.clientX, y: e.clientY }) });\nui.moreButton(el, items); // opens items() under the button",
		],
	],
	modals: [
		["// Titles are verb phrases", "// The host draws these. Titles are verb phrases"],
		[
			"    { id: 'open', kind: 'checkbox', label: 'Open it now', value: true },\n  ],\n}) });",
			"    { id: 'open', kind: 'checkbox', label: 'Open it now', value: true },\n    { id: 'caps', kind: 'multi', label: 'Capabilities', value: ['read'], options: [{ value: 'read', label: 'Read' }, { value: 'write', label: 'Write', detail: 'Commit and push' }] },\n  ],\n}) });\n// ui.modal takes the whole spec: body blocks and your own actions\nui.button(el, { text: 'Modal', onClick: () => ui.modal({\n  title: 'Import notes', width: 'wide',\n  body: [{ text: 'Copies these folders into the vault.' }, { list: ['Projects', 'Archive'] }, { code: '~/Notes' }],\n  actions: [{ id: 'cancel', label: 'Cancel' }, { id: 'import', label: 'Import', primary: true }],\n}) });",
		],
	],
	// Badges and dots have a demo of their own here (`badges`).
	states: [
		["\nfor (const tone of ['default', 'accent', 'danger', 'success']) ui.badge(el, tone, tone);", ""],
		["\nfor (const tone of ['default', 'accent', 'danger', 'success']) ui.statusDot(el, tone, tone);", ""],
	],
	// A host notice has no action button and no handle.
	notices: [
		["for (const kind of", "// the host draws a notice\nfor (const kind of"],
		[
			"\nui.button(el, { text: 'With an action', onClick: () => {\n  const n = ui.notice('2 items need review.', { timeoutMs: 0, action: { text: 'Review', onClick: () => {} } });\n  // n.setText(...) changes it; n.hide() removes it\n} });",
			"",
		],
	],
	controls: [
		[
			"const kind = ui.field(el,",
			"const notes = ui.field(el, { label: 'Notes', fill: true });\nui.textInput(notes.control, { multiline: true, rows: 3, placeholder: 'Several lines' });\nconst kind = ui.field(el,",
		],
		[
			"ui.toggle(el, { value: true, label: 'Open on startup', onChange: (v) => {} });\nui.toggle(el, { value: false, label: 'Unavailable', disabled: true });\nui.slider(el, { min: 10, max: 30, value: 16, label: 'Font size', onChange: (v) => {} });",
			"const size = ui.field(el, { label: 'Font size', inline: true });\nui.slider(size.control, { min: 10, max: 30, value: 16, label: 'Font size', onChange: (v) => {} });\nconst startup = ui.field(el, { label: 'Open on startup', inline: true });\nui.toggle(startup.control, { value: true, label: 'Open on startup', onChange: (v) => {} });\nconst off = ui.field(el, { label: 'Unavailable', inline: true });\nui.toggle(off.control, { value: false, label: 'Unavailable', disabled: true });",
		],
	],
	"code-block": [
		[
			"  \"const note = app.workspace.getActiveFile();\",\n  \"if (note) ui.notice('Reading ' + note.path + ', a line long enough that the box scrolls sideways instead of wrapping it');\",",
			"  \"const text = await file.text();\",\n  \"if (text) ui.notice('Read ' + text.length + ' characters, a line long enough that the box scrolls sideways instead of wrapping it');\",",
		],
	],
	boards: [[" // or MarkdownRenderer.render", ""]],
};
