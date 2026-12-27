// The Create form's last step: what will be made, and two ways to hand it to the user's agent: Quick Create (the brief,
// to start now) and + Work Queue (a request to file it as an initiative, HELENITE-421). For a picked kind it also shows
// the brief, the same work as a terminal command, and how to open or load the result; an idea has none of those yet.
// Once either button has handed it over the step closes out: only what will be made and a line saying so stay.
// Nothing here writes to the vault.
import { button, callout, card, disclosure, keyValue, notice, toolbar } from "@helenite/ui-kit";
import { APP_TEMPLATES, AUDIENCES, KINDS, SCOPES, SCREENS, SURFACES, WIDGET_SIZES, textOf } from "../../create/model.js";
import { command, openSteps, rebuildCommand } from "../../create/commands.js";
import { brief, initiativeRequest } from "../../create/brief.js";
import { h, snippet } from "../../docs/render.js";

const SENDS = {
	queue: {
		text: "Work Queue", icon: "plus", variant: "primary", message: initiativeRequest,
		title: "Add it to your work queue. It is designed and built in the background.",
		done: "Filed in the work queue. Follow it on the board.", notice: "Filed in the work queue",
	},
	quick: {
		text: "Quick Create", icon: "zap", message: brief,
		title: "Start now in a chat. Your agent asks a few questions, shows drawings, then builds.",
		done: "Sent to your agent. Follow it in the chat.", notice: "Sent to your agent",
	},
};

function summary(p) {
	if (p.kind === "idea") return [{ key: "Kind", value: "Your agent recommends it" }, { key: "Idea", value: p.description.replace(/\n+/g, " ") }];
	const rows = [{ key: "Kind", value: textOf(KINDS, p.kind) }, { key: "Name", value: p.name }];
	if (p.id) rows.push({ key: "Id", value: p.id });
	rows.push({ key: "Folder", value: p.folder });
	if (p.source) rows.push({ key: "Source", value: p.source.replace("$HOME", "~") });
	if (p.kind === "plugin") {
		rows.push({ key: "For", value: textOf(AUDIENCES, p.audience) }, { key: "Runs in", value: textOf(SCOPES, p.scope) });
		rows.push({ key: "Adds", value: p.surfaces.map((s) => textOf(SURFACES, s)), empty: "Decided from the description" });
	}
	if (p.kind === "app") {
		rows.push({ key: "Built as", value: textOf(APP_TEMPLATES, p.template) });
	}
	if (p.kind !== "theme") rows.push({ key: "Screens", value: textOf(SCREENS, p.screens) });
	if (p.widgets.length) {
		rows.push({ key: "Widget", value: p.widgets.map((w) => textOf(WIDGET_SIZES, w)) });
		if (p.widgetShows) rows.push({ key: "Widget shows", value: p.widgetShows.replace(/\n+/g, "; ") });
	}
	if (p.kind === "app" && p.notes) rows.push({ key: "Reads", value: p.notes });
	if (p.description) rows.push({ key: "Does", value: p.description });
	return rows;
}

/** The closing line once the agent has it: nothing below it is left to do. */
const drawSent = (page, how) => callout(page, { tone: "success", text: SENDS[how].done });

/**
 * `state` outlives a redraw: whether a request is on its way, whether the brief is open, `sent` (what was last handed
 * to the agent and by which button; while the form still gives that brief the step stays closed out) and `settle`,
 * which the drawing on screen sets so a request that started on an earlier one finishes on it.
 */
export function drawMake(page, p, { api, state }) {
	keyValue(card(page, { title: "What will be made", icon: "package" }).body, summary(p));

	const text = brief(p);
	state.settle = null;
	if (state.sent?.brief === text) {
		drawSent(page, state.sent.how);
		return;
	}
	const bar = toolbar(page, { label: "Make it" });
	const buttons = Object.entries(SENDS).map(([how, s]) => {
		const b = button(bar, { text: s.text, icon: s.icon, variant: s.variant, onClick: () => send(how) });
		b.el.title = s.title;
		return b;
	});
	buttons[0].el.classList.add("hel-toolbar-end", "ps-queue");
	const busy = (on) => { for (const b of buttons) b.setBusy(on); };
	busy(state.sending);

	const failed = callout(page, { tone: "danger", text: "", live: true });
	failed.hide();

	// Everything after the buttons is another way to make it, so it goes once the agent has it. It is drawn into the
	// page itself, so the page spaces its cards.
	const before = page.children.length;
	if (p.kind !== "idea") drawRest(page, p, api, state);
	const rest = [...page.children].slice(before);

	state.settle = (error) => {
		busy(false);
		if (state.sent?.brief === text) {
			for (const el of [bar, failed.el, ...rest]) el.remove();
			drawSent(page, state.sent.how);
		} else if (error) {
			const instead = p.kind === "idea" ? "Type your idea in a chat instead." : "Run the command under “In a terminal” yourself instead.";
			failed.setText(`The agent could not be reached: ${error.message ?? error}. ${instead}`);
			failed.show();
		}
	};

	async function send(how) {
		if (state.sending) return;
		state.sending = true;
		busy(true);
		let error = null;
		try {
			// false: this Helenite has no agent to hand it to.
			if ((await api.agent.ask(SENDS[how].message(p))) === false) throw new Error("no agent is available");
			state.sent = { brief: text, how };
			notice(SENDS[how].notice, { kind: "success" });
		} catch (err) {
			error = err;
		}
		state.sending = false;
		state.settle?.(error);
	}
}

/** The brief, the same work as a terminal command, and how to open or load the result. */
function drawRest(page, p, api, state) {
	const shown = disclosure(page, { title: "The brief it gets", compact: true, open: state.briefOpen, onToggle: (open) => { state.briefOpen = open; shown.setOpen(open); } });
	snippet(shown.body, brief(p), { label: "Brief" });

	const terminal = card(page, { title: "In a terminal", icon: "terminal", prose: true });
	const writes = [p.folder, p.installed, p.source?.replace("$HOME", "~")].filter((v, i, all) => v && all.indexOf(v) === i).join(" and ");
	h(terminal.body, "p", `Run this in the project's folder (it needs Node 22 or later and npm). It writes ${writes}, and stops if ${p.installed ? "one" : "that"} is already in use.${p.kind === "plugin" && p.audience === "just-me" ? " It makes the TypeScript project; the single-file form needs your agent (plugin_scaffold)." : ""}`);
	snippet(terminal.body, command(p), { label: "Command" });

	const next = card(page, { title: p.kind === "app" ? "Open it" : "Load it", icon: p.kind === "app" ? "app-window" : "plug", prose: true });
	const list = h(next.body, "ol");
	for (const step of openSteps(p)) h(list, "li", step);
	if (p.kind === "app") {
		button(next.footer, {
			text: `Open ${p.name}`, icon: "app-window",
			onClick: () => Promise.resolve().then(() => api.workspace.openApp(p.id)).catch(() => notice(`Helenite does not list ${p.name} yet. Make it first, then run “Apps: Rescan apps”.`, { kind: "error" })),
		});
	}
	if (p.kind === "plugin" || p.source) {
		h(next.body, "p", p.source ? "After you change it, build again:" : "After you change it, build and copy again; Helenite reloads an enabled plugin by itself.");
		snippet(next.body, rebuildCommand(p), { label: "Rebuild command" });
	}
}
