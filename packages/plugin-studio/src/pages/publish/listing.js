// The Listing card (what the project says, and the four fields the author fills in) and the buttons under it.
import { CATEGORIES, capabilityName, formErrors, sortCapabilities } from "@helenite/registry";
import { button, callout, card, copyText, dropdown, field, keyValue, notice, textInput, toolbar } from "@helenite/ui-kit";
import { submitBrief, submitCommand, valuesOf } from "./brief.js";

const FIELDS = [
	{ key: "repo", label: "GitHub repository", placeholder: "owner/name" },
	{ key: "author", label: "Author", placeholder: "Shown on the Hub" },
	{ key: "category", label: "Category" },
	{ key: "screenshots", label: "Screenshot links", placeholder: "https://… (optional)" },
];

const asks = (capabilities) => [...new Set(sortCapabilities(capabilities).map((c) => (c.id === "network" && c.detail ? `${capabilityName(c)}: ${c.detail}` : capabilityName(c))))].join(", ");

/** The card's rows. `taken` is false when Obsidian's plugin ids could not be read. */
export function factsOf({ project, entry, result, checkedIds }) {
	const rows = [
		{ key: "Name", value: entry.name },
		{ key: "Version", value: project.manifest.version ?? "" },
		{ key: "Asks for", value: asks(result.capabilities), empty: "Nothing" },
	];
	if (project.inRepo) rows.push({ key: "Source", value: `This repository · ${project.inRepo}` });
	if (!checkedIds) rows.push({ key: "Obsidian id", value: `${entry.id}: not checked` });
	return rows;
}

/**
 * Draws the card. `fields` is the live values object, changed as the user types (`onChange` then saves it). Returns
 * `check()`, which marks what is missing or wrong and says whether the form is good.
 */
export function drawListing(page, { facts, fields, inRepo, onChange }) {
	const body = card(page, { title: "Listing" }).body;
	keyValue(body, facts);
	const handles = {};
	for (const f of FIELDS) {
		if (f.key === "repo" && inRepo) continue;
		const handle = (handles[f.key] = field(body, { label: f.label, fill: true }));
		const set = (value) => {
			fields[f.key] = value;
			handle.setError(null);
			onChange();
		};
		if (f.key === "category") {
			dropdown(handle.control, { value: fields.category, options: [{ value: "", text: "Choose a category" }, ...CATEGORIES.map((c) => ({ value: c, text: c }))], onChange: set });
		} else textInput(handle.control, { value: fields[f.key], placeholder: f.placeholder, onInput: set });
	}
	return function check() {
		const errors = formErrors(valuesOf(fields), { inRepo });
		for (const [key, handle] of Object.entries(handles)) handle.setError(errors[key] ?? null);
		return Object.keys(errors).length === 0;
	};
}

/**
 * Command and Submit. `state` outlives a redraw: the message last handed to the agent, and whether one is on its way.
 * Returns `changed()`, which takes the sent line away once the form no longer gives that message.
 */
export function drawSend(page, { api, state, check, fields, target, disabled }) {
	const bar = toolbar(page, { label: "Submit" });
	const command = () => submitCommand(target.folder, fields, target);
	const message = () => submitBrief({ name: target.name, id: target.id, listed: Boolean(target.before), command: command() });
	button(bar, { text: "Command", icon: "copy", onClick: () => check() && copyText(command(), "Command copied") }).el.classList.add("hel-toolbar-end");
	const submit = button(bar, { text: "Submit", icon: "upload", variant: "primary", disabled, onClick: () => send() });
	const line = callout(page, { tone: "success", text: "", live: true });
	const show = (tone, text) => {
		line.setTone(tone);
		line.setText(text);
		line.show();
	};
	const changed = () => {
		if (state.sent === message()) show("success", "Sent to your agent. Follow it in the chat.");
		else line.hide();
	};

	async function send() {
		if (!check() || state.sending) return;
		const text = message();
		state.sending = true;
		submit.setBusy(true);
		try {
			// false: this Helenite has no agent to hand it to.
			if ((await api.agent.ask(text)) === false) throw new Error("no agent is available");
			state.sent = text;
			notice("Sent to your agent", { kind: "success" });
			changed();
		} catch (err) {
			show("danger", `The agent could not be reached: ${err.message ?? err}. Copy the command and run it instead.`);
		} finally {
			state.sending = false;
			submit.setBusy(false);
		}
	}

	changed();
	return changed;
}
