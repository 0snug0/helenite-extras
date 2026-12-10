// The Create form's input steps, drawn with ui-kit parts: what to make, its name and purpose (or just the idea), and the details its kind
// asks for (a plugin's helenite-plugin-creator rows, an app's template; both their screens and widget). Each draw returns the fields whose
// errors the page sets as the form changes, so typing never redraws (and never loses focus).
import { callout, checkList, choiceList, field, previewButton, rollingExample, textInput } from "@helenite/ui-kit";
import { IDEAS } from "../../create/ideas.js";
import { APP_TEMPLATES, AUDIENCES, KINDS, SCOPES, SCREENS, SURFACES, WIDGET_SIZES, slug } from "../../create/model.js";

const options = (list) => list.map(({ value, text, detail }) => ({ value, text, detail }));

/** Pick one, under a visible label: a radio list, since picking only marks the choice. */
function choice(el, label, list, value, onChange) {
	const f = field(el, { label, fill: true });
	choiceList(f.control, { label, options: options(list), value, indicator: "radio", onChange });
	return f;
}

/** The step's heading already asks what to make, so the list is drawn without a field label of its own. */
export function drawKind(el, form, { set }) {
	choiceList(el, { label: "What to make", options: options(KINDS), value: form.kind, indicator: "radio", onChange: (v) => set({ kind: v }) });
	return {};
}

/** One label and one box, with a changing example in it while it is empty. `stop` ends the example's timer. */
function drawIdea(el, form, set) {
	const label = "Describe your idea";
	const description = field(el, { label, fill: true });
	const box = textInput(description.control, { value: form.description, multiline: true, rows: 4, label, onInput: (v) => set({ description: v }) });
	const { stop } = rollingExample(box, { examples: IDEAS });
	return { description, stop };
}

export function drawAbout(el, form, { set }) {
	if (form.kind === "idea") return drawIdea(el, form, set);
	const name = field(el, { label: "Name", fill: true });
	textInput(name.control, { value: form.name, placeholder: "Reading list", onInput: (v) => set({ name: v }) });
	let id = null;
	if (form.kind !== "theme") {
		id = field(el, { label: "Id", hint: "Lowercase letters, digits and hyphens. Left empty, it comes from the name.", fill: true });
		const input = textInput(id.control, { value: form.id, placeholder: slug(form.name) || "reading-list", onInput: (v) => set({ id: v }) });
		id.input = input;
	}
	const desc = field(el, { label: "Description", hint: "What it should do. It goes into the project, and the agent builds from it.", fill: true });
	textInput(desc.control, { value: form.description, multiline: true, rows: 4, onInput: (v) => set({ description: v }) });
	return { name, id };
}

/** The choices with a play button each, which shows an animation of what picking it means. */
const previewed = (list, titleOf = (o) => o.text) => list.map((o) => ({
	value: o.value, text: o.text, detail: o.detail, tag: o.tag,
	trailing: (el) => { previewButton(el, { label: `Show what ${o.text} looks like`, scene: o.value, title: titleOf(o), caption: o.caption }); },
}));

/** Reactive is picked already; Desktop only says what it costs. */
function drawScreens(el, form, set) {
	const label = "What screens is it for?";
	const f = field(el, { label, fill: true });
	choiceList(f.control, { label, options: previewed(SCREENS), value: form.screens, indicator: "radio", onChange: (v) => { set({ screens: v }); warn(v); } });
	const warning = callout(el, { tone: "warning", text: "In the side bar or on a phone this will be hard to use. Reactive fits all of them." });
	const warn = (v) => (v === "desktop" ? warning.show() : warning.hide());
	warn(form.screens);
}

/** The widget sizes, and what the widget shows once one is ticked. Shown and hidden without a redraw. */
function drawWidgets(el, form, set) {
	const label = "Add a widget?";
	const f = field(el, { label, fill: true, hint: "A widget is a small card that shows one thing at a glance. Click it to open the full view. Tick none to skip." });
	choiceList(f.control, { label, multi: true, indicator: "check", options: previewed(WIDGET_SIZES, (o) => `${o.text} widget`), value: form.widgets, onChange: (v) => { set({ widgets: v }); toggle(v); } });
	const shows = field(el, { label: "What should the widget show?", hint: "Left empty, your agent suggests it.", fill: true });
	textInput(shows.control, { value: form.widgetShows, multiline: true, rows: 3, placeholder: "Small: the score\nMedium: score by quarter\nOption: which team", onInput: (v) => set({ widgetShows: v }) });
	const toggle = (v) => { shows.el.hidden = !v.length; };
	toggle(form.widgets);
}

function drawPluginDetails(el, form, set) {
	choice(el, "Who is it for?", AUDIENCES, form.audience, (v) => set({ audience: v }));
	choice(el, "Where does it run?", SCOPES, form.scope, (v) => set({ scope: v }));
	const surfaces = field(el, { label: "What it adds", hint: "Leave all off and the agent decides from the description. The first one picked sets the starting template." });
	checkList(surfaces.control, { label: "What it adds", options: options(SURFACES), value: form.surfaces, onChange: (v) => set({ surfaces: v }) });
	drawScreens(el, form, set);
	drawWidgets(el, form, set);
	const settings = field(el, { label: "Settings", hint: "One per line, if you know them. Left empty, the agent proposes them from what the plugin does.", fill: true });
	textInput(settings.control, { value: form.settings, multiline: true, rows: 3, placeholder: "Date format\nShow the result count", onInput: (v) => set({ settings: v }) });
	return {};
}

function drawAppDetails(el, form, set) {
	choice(el, "How it is built", APP_TEMPLATES, form.template, (v) => set({ template: v }));
	drawScreens(el, form, set);
	drawWidgets(el, form, set);
	const notes = field(el, { label: "Notes it reads", hint: "A folder or glob, such as Books/**. Left empty, the app asks for no notes.", fill: true });
	textInput(notes.control, { value: form.notes, placeholder: "Books/**", onInput: (v) => set({ notes: v }) });
	return {};
}

export function drawDetails(el, form, { set }) {
	return form.kind === "app" ? drawAppDetails(el, form, set) : drawPluginDetails(el, form, set);
}
