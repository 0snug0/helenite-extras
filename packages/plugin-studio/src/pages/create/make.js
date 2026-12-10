// The Create form's last step: what will be made, a button that asks the user's agent session to file the brief as an
// initiative in the work queue (HELENITE-421), the brief itself, the same work as a terminal command, and how to open or
// load the result. Once it is filed the step closes out: only what will be made and a line saying so stay. Nothing here
// writes to the vault.
import { button, callout, card, disclosure, keyValue, notice, toolbar } from "@helenite/ui-kit";
import { APP_TEMPLATES, AUDIENCES, KINDS, SCOPES, SCREENS, SURFACES, WIDGET_SIZES, textOf } from "../../create/model.js";
import { command, openSteps, rebuildCommand } from "../../create/commands.js";
import { brief, initiativeRequest } from "../../create/brief.js";
import { h, snippet } from "../../docs/render.js";

const NOUN = { plugin: "plugin", app: "app", theme: "theme" };

function summary(p) {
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

/** The closing line once the agent has the request: nothing below it is left to do. */
function drawSent(body) {
	body.replaceChildren();
	callout(body, { tone: "success", text: "Filed as an initiative in the work queue. Follow it on the board; there is nothing more to do here." });
}

/**
 * `state` outlives a redraw: whether a request is on its way, whether the brief is open, and `sent`, the request last
 * handed to the agent. While the form still gives that request the step stays closed out.
 */
export function drawMake(page, p, { api, state }) {
	keyValue(card(page, { title: "What will be made", icon: "package" }).body, summary(p));

	const agent = card(page, { title: "With the work queue", icon: "list-todo", prose: true });
	const text = initiativeRequest(p);
	if (state.sent === text) {
		drawSent(agent.body);
		return;
	}
	h(agent.body, "p", `Your agent files this ${NOUN[p.kind]} as an initiative in the work queue (an agent session starts if none is running). The queue designs it, splits it into tasks, asks you to approve the design, then builds the tasks and lands them in one pull request.`);
	const send = button(toolbar(agent.body, { label: "With the work queue" }), {
		text: "Add to the work queue", icon: "list-plus", variant: "primary",
		onClick: async () => {
			if (state.sending) return;
			state.sending = true;
			send.setBusy(true);
			try {
				// false: this Helenite has no agent to hand it to.
				if ((await api.agent.ask(text)) === false) throw new Error("no agent is available");
				state.sent = text;
				for (const el of rest) el.remove();
				drawSent(agent.body);
				notice("Filed in the work queue", { kind: "success" });
			} catch (err) {
				failed.setText(`The agent could not be reached: ${err?.message ?? err}. Run the command under “In a terminal” yourself instead.`);
				failed.show();
			} finally {
				state.sending = false;
				send.setBusy(false);
			}
		},
	});
	send.setBusy(state.sending);
	const failed = callout(agent.body, { tone: "danger", text: "", live: true });
	failed.hide();

	// Everything after the button is another way to make it, so it goes once the agent has the brief. It is drawn into
	// the page itself, so the page spaces its cards.
	const before = page.children.length;
	drawRest(page, p, api, state);
	const rest = [...page.children].slice(before);
}

/** The brief, the same work as a terminal command, and how to open or load the result. */
function drawRest(page, p, api, state) {
	const shown = disclosure(page, { title: "The brief it gets", compact: true, open: state.briefOpen, onToggle: (open) => { state.briefOpen = open; shown.setOpen(open); } });
	snippet(shown.body, brief(p), { label: "Brief" });

	const terminal = card(page, { title: "In a terminal", icon: "terminal", prose: true });
	const writes = [p.folder, p.installed, p.source?.replace("$HOME", "~")].filter(Boolean).join(" and ");
	const needs = p.kind === "theme" ? "" : ", npm and pnpm";
	h(terminal.body, "p", `Run this in the vault's folder (it needs Node 22 or later${needs}). It writes ${writes}, and stops if one is already in use.${p.kind === "plugin" && p.audience === "just-me" ? " It makes the TypeScript project; the single-file form needs your agent (plugin_scaffold)." : ""}`);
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
