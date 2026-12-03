// The Create form's input steps, drawn with ui-kit parts: what to make, its name and purpose, and the details its kind
// asks for (a plugin's helenite-plugin-creator rows, an app's template and placement). Each draw returns the fields whose
// errors the page sets as the form changes, so typing never redraws (and never loses focus).
import { checkList, choiceList, dropdown, field, textInput } from "@helenite/ui-kit";
import { APP_TEMPLATES, AUDIENCES, KINDS, PLACEMENTS, REPOS, SCOPES, SURFACES, slug } from "../../create/model.js";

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

export function drawAbout(el, form, { set, saveRepo }) {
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
	const repo = field(el, { label: "helenite-extras is", hint: "The folder you opened as a vault, or extras/ inside the Helenite app's repository.", fill: true });
	dropdown(repo.control, { value: form.repo, options: REPOS, onChange: (v) => { set({ repo: v }); saveRepo(v); } });
	return { name, id };
}

function drawPluginDetails(el, form, set) {
	choice(el, "Who is it for?", AUDIENCES, form.audience, (v) => set({ audience: v }));
	choice(el, "Where does it run?", SCOPES, form.scope, (v) => set({ scope: v }));
	const surfaces = field(el, { label: "What it adds", hint: "Leave all off and the agent decides from the description. The first one picked sets the starting template." });
	checkList(surfaces.control, { label: "What it adds", options: options(SURFACES), value: form.surfaces, onChange: (v) => set({ surfaces: v }) });
	const settings = field(el, { label: "Settings", hint: "One per line, if you know them. Left empty, the agent proposes them from what the plugin does.", fill: true });
	textInput(settings.control, { value: form.settings, multiline: true, rows: 3, placeholder: "Date format\nShow the result count", onInput: (v) => set({ settings: v }) });
	return {};
}

function drawAppDetails(el, form, set) {
	choice(el, "How it is built", APP_TEMPLATES, form.template, (v) => set({ template: v }));
	const where = field(el, { label: "Where it shows", hint: "Every view must work in each place picked, from a wide tab down to a narrow side panel." });
	checkList(where.control, { label: "Where it shows", options: options(PLACEMENTS), value: form.placements, onChange: (v) => set({ placements: v }) });
	const notes = field(el, { label: "Notes it reads", hint: "A folder or glob, such as Books/**. Left empty, the app asks for no notes.", fill: true });
	textInput(notes.control, { value: form.notes, placeholder: "Books/**", onInput: (v) => set({ notes: v }) });
	return { placements: where };
}

export function drawDetails(el, form, { set }) {
	return form.kind === "app" ? drawAppDetails(el, form, set) : drawPluginDetails(el, form, set);
}
