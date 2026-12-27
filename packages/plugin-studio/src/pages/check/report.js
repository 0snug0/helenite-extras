// Draws a check's result with ui-kit parts: a summary, a card per file with a table of findings (each with a button to
// the Design System page to use instead), the ignored findings, and the same check as a terminal command.
import { button, callout, card, countBadge, disclosure, emptyState, table } from "@helenite/ui-kit";
import { DS_SECTIONS } from "../../docs/docs.js";
import { quote } from "../../create/model.js";
import { h, openDesignSystem, snippet } from "../../docs/render.js";
import { count } from "./run.js";

function designButton(el, ds, api) {
	if (!ds) return;
	const title = ds.page === "tokens" ? "Tokens" : DS_SECTIONS[ds.section];
	const params = ds.page === "tokens" ? { page: "tokens" } : { page: "components", section: ds.section };
	button(el, { icon: ds.page === "tokens" ? "palette" : "component", label: `${title} in the Design System`, variant: "icon", onClick: () => openDesignSystem(api, params) });
}

export function drawReport(page, { project, result, unread }, { api, repo }) {
	const { findings, ignored, checked, failed } = result;
	const files = [...new Set(findings.map((f) => f.file))];
	const summary = [
		findings.length ? `${count(findings.length, "finding")} in ${count(files.length, "file")}` : "No findings",
		`${count(checked.length, "file")} checked`,
		`${ignored.length} ignored`,
	].join(" · ");
	callout(page, { text: summary, tone: findings.length ? "warning" : "success" });
	if (unread.length) callout(page, { text: `Could not read ${[...unread].sort().join(", ")}.`, tone: "warning" });
	if (failed.length) callout(page, { text: `Could not check ${failed.map((f) => f.file).join(", ")}.`, tone: "warning" });
	if (!findings.length) {
		emptyState(page, checked.length ? `Nothing in ${project.folder} drifts from the design system.` : `${project.folder} has no sources to check.`);
	}
	for (const file of files) {
		const rows = findings.filter((f) => f.file === file);
		const c = card(page, { title: file, icon: "file-code" });
		countBadge(c.head, rows.length, { label: rows.length === 1 ? "finding" : "findings", max: 99 });
		table(c.body, {
			minWidth: "480px",
			columns: [
				{ key: "line", title: "Line", fit: true, align: "end", cell: (f) => String(f.line) },
				{ key: "finding", title: "Finding", cell: (f) => f.message },
				{ key: "use", title: "Use instead", cell: (f) => f.use.text },
			],
			rows,
			actions: (f, cell) => designButton(cell, f.use.ds, api),
		});
	}
	if (ignored.length) {
		const box = disclosure(page, { title: `Ignored findings (${ignored.length})`, compact: true });
		table(box.body, {
			minWidth: "480px",
			columns: [
				{ key: "at", title: "Where", cell: (f) => `${f.file}:${f.line}` },
				{ key: "finding", title: "Finding", cell: (f) => f.message },
				{ key: "reason", title: "Reason", cell: (f) => f.reason },
			],
			rows: ignored,
		});
	}
	drawTerminal(page, project, repo);
}

/** The same check from a terminal, and the way to check what no app can read. */
export function drawTerminal(page, project, repo) {
	const script = `node ${repo}scripts/design-check.mjs`;
	const c = card(page, { title: "From a terminal", icon: "terminal", prose: true });
	if (project) {
		h(c.body, "p", "The same check, run from the project's folder. To keep a finding, write hel-ignore <rule>: reason in a comment on its line or the line above.");
		snippet(c.body, `${script} ${quote(project.folder)}`, { label: "Command" });
	}
	callout(c.body, { text: "Installed themes are not listed: no app may read .helenite/. Check one with this command, with its folder's name.", tone: "info" });
	snippet(c.body, `${script} ${quote(".helenite/themes/<Name>")}`, { label: "Theme command" });
}
