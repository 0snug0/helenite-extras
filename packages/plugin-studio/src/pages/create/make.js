// The Create form's last step: what will be made, a button that hands the brief to the user's agent session, the brief
// itself, the same work as a terminal command, and how to open or load the result. Nothing here writes to the vault.
import { button, card, disclosure, keyValue, notice, toolbar } from "@helenite/ui-kit";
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

/** `state` outlives a redraw: whether a brief is on its way and whether the brief is open. */
export function drawMake(page, p, { api, state }) {
	keyValue(card(page, { title: "What will be made" }).body, summary(p));

	const agent = card(page, { title: "With your agent" });
	h(agent.body, "p", `Your newest agent session gets a brief and makes the ${NOUN[p.kind]} (one starts if none is running). It scaffolds with create-helenite, then builds what the description asks for${p.kind === "plugin" ? ", asking you only what the form left open" : ""}.`);
	const send = button(toolbar(agent.body, { label: "With your agent" }), {
		text: "Send to agent", icon: "bot", variant: "primary",
		onClick: async () => {
			if (state.sending) return;
			state.sending = true;
			send.setBusy(true);
			try {
				// false: this Helenite has no agent to hand it to.
				if ((await api.agent.ask(brief(p))) === false) throw new Error("no agent is available");
				notice("Sent to your agent session", { kind: "success" });
			} catch (err) {
				notice(`The agent could not be reached: ${err?.message ?? err}. Run the command yourself instead.`, { kind: "error" });
			} finally {
				state.sending = false;
				send.setBusy(false);
			}
		},
	});
	send.setBusy(state.sending);

	const shown = disclosure(page, { title: "The brief it gets", compact: true, open: state.briefOpen, onToggle: (open) => { state.briefOpen = open; shown.setOpen(open); } });
	snippet(shown.body, brief(p), { label: "Brief" });

	const terminal = card(page, { title: "In a terminal" });
	const writes = [p.folder, p.installed, p.source?.replace("$HOME", "~")].filter(Boolean).join(" and ");
	const needs = p.kind === "theme" ? "" : ", npm and pnpm";
	h(terminal.body, "p", `Run this in the vault's folder (it needs Node 22 or later${needs}). It writes ${writes}, and stops if one is already in use.${p.kind === "plugin" && p.audience === "just-me" ? " It makes the TypeScript project; the single-file form needs your agent (plugin_scaffold)." : ""}`);
	snippet(terminal.body, command(p), { label: "Command" });

	const next = card(page, { title: p.kind === "app" ? "Open it" : "Load it" });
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
