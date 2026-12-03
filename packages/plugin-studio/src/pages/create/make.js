// The Create form's last step: what will be made, a button that hands the brief to the user's agent session, the brief
// itself, the same work as a terminal command, and how to open or load the result. Once the brief is sent the step
// closes out: only what will be made and a line saying the agent has it stay. Nothing here writes to the vault.
import { button, callout, card, disclosure, keyValue, notice, toolbar } from "@helenite/ui-kit";
import { APP_TEMPLATES, AUDIENCES, KINDS, PLACEMENTS, SCOPES, SURFACES, textOf } from "../../create/model.js";
import { command, openSteps, rebuildCommand } from "../../create/commands.js";
import { brief } from "../../create/brief.js";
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
		rows.push({ key: "Built as", value: textOf(APP_TEMPLATES, p.template) }, { key: "Shows in", value: p.placements.map((v) => textOf(PLACEMENTS, v)) });
		if (p.notes) rows.push({ key: "Reads", value: p.notes });
	}
	if (p.description) rows.push({ key: "Does", value: p.description });
	return rows;
}

/** The closing line once the agent has the brief: nothing below it is left to do. */
function drawSent(body, p) {
	body.replaceChildren();
	callout(body, { tone: "success", text: `Sent to your agent session. It is making ${p.name} in ${p.folder}; follow along there. There is nothing more to do here.` });
}

/**
 * `state` outlives a redraw: whether a brief is on its way, whether the brief is open, and `sent`, the brief last handed
 * to the agent. While the form still gives that brief the step stays closed out.
 */
export function drawMake(page, p, { api, state }) {
	keyValue(card(page, { title: "What will be made", icon: "package" }).body, summary(p));

	const agent = card(page, { title: "With your agent", icon: "bot", prose: true });
	const text = brief(p);
	if (state.sent === text) {
		drawSent(agent.body, p);
		return;
	}
	h(agent.body, "p", `Your newest agent session gets a brief and makes the ${NOUN[p.kind]} (one starts if none is running). It scaffolds with create-helenite, then builds what the description asks for${p.kind === "plugin" ? ", asking you only what the form left open" : ""}.`);
	const send = button(toolbar(agent.body, { label: "With your agent" }), {
		text: "Send to agent", icon: "bot", variant: "primary",
		onClick: async () => {
			if (state.sending) return;
			state.sending = true;
			send.setBusy(true);
			try {
				// false: this Helenite has no agent to hand it to.
				if ((await api.agent.ask(text)) === false) throw new Error("no agent is available");
				state.sent = text;
				for (const el of rest) el.remove();
				drawSent(agent.body, p);
				notice("Sent to your agent session", { kind: "success" });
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
