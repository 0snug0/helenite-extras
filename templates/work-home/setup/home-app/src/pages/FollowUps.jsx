// Follow-ups: drafts to send (email and chat), meetings that look duplicated (from the bridge's find-duplicates, kept in
// api.store until refreshed) and meetings recorded in two parts. Nothing is sent from here: the drafts open as notes.
import { badge, card, copyText, emptyState, errorState, loadingState, notice, statusText, table, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { useEffect } from "preact/hooks";
import { addDays, dayLabel, dayOf, ymd } from "../lib/dates.js";
import { brandIcon } from "../lib/brand.js";
import { draftMessage, draftsOf } from "../lib/lists.js";
import { meetingTitle, splitParts } from "../lib/meetings.js";

const validPair = (p) => p && typeof p.a === "string" && typeof p.b === "string" && p.a && p.b;

export default function FollowUps() {
	const { api, s, data, duplicates, setDuplicates, requests, refresh } = useApp();
	const { emails, chats, meetings } = data;
	const today = ymd(new Date());
	const byPath = new Map(meetings.notes.map((n) => [n.path, n]));
	const titleOf = (path) => { const n = byPath.get(path); return n ? meetingTitle(n, s) : path.split("/").pop().replace(/\.md$/, ""); };
	const open = (path) => api.workspace.openNote(path);
	const link = (td, text, path) => actionButton(td, { text, variant: "link", onClick: () => open(path) });

	const drawDrafts = (el) => {
		const c = card(el, { title: "Drafts", icon: "send" });
		const bar = toolbar(c.head, { label: "Drafts" });
		actionButton(bar, { variant: "icon", icon: "pencil", label: "Draft follow-ups", busy: requests.busy.has("followups"), onClick: () => requests.run("followups", "followups", {}, {
			label: "Draft follow-ups", done: (out) => { notice(typeof out === "string" && out ? out : "Follow-ups drafted", { kind: "success" }); refresh(); },
		}) });
		if (emails.loading || chats.loading) { loadingState(c.body, "Reading drafts…"); return; }
		if (emails.error || chats.error) { errorState(c.body, `Could not read the drafts: ${(emails.error ?? chats.error)?.message ?? ""}`, refresh, { variant: "inline" }); return; }
		const rows = draftsOf(emails.notes.filter((n) => n.path.startsWith(`${s.draftsEmailFolder}/`)), chats.notes, s);
		if (!rows.length) { emptyState(c.body, "No follow-ups waiting to be sent.", { variant: "inline" }); return; }
		table(c.body, {
			rows,
			columns: [
				{ key: "kind", title: "", fit: true, cell: (r, td) => { if (!brandIcon(td, r.kind, s.chatLabel)) badge(td, r.kind === "email" ? "Email" : s.chatLabel, r.kind === "email" ? "accent" : "default"); } },
				{ key: "title", title: "Follow-up", cell: (r, td) => { link(td, r.title, r.path); } },
				{ key: "to", title: "To", truncate: true, cell: (r) => r.to },
				{ key: "due", title: "Due", fit: true, cell: (r, td) => { if (r.due) badge(td, dayLabel(r.due), r.due < today ? "danger" : "default"); } },
				{ key: "status", title: "Status", fit: true, cell: (r, td) => { statusText(td, r.status, r.status === "drafted" ? "accent" : "default"); } },
			],
			actions: (r, cell) => {
				if (r.kind === "chat") actionButton(cell, { variant: "icon", icon: "copy", label: "Copy response", onClick: async () => {
					const text = draftMessage(await api.vault.read(r.path).catch(() => ""));
					if (text) await copyText(text);
					else notice("This draft has no message block to copy yet.");
				} });
				actionButton(cell, { variant: "icon", icon: "x", label: "Dismiss", onClick: async () => {
					try {
						await api.notes.update(r.path, { [s.statusField]: "dismissed" });
						notice(`Dismissed: ${r.title}`, { kind: "success" });
						refresh();
					} catch (e) { notice(`Could not dismiss the follow-up: ${e?.message ?? e}`, { kind: "error" }); }
				} });
			},
		});
	};

	// A pair is only shown while both notes exist: one already merged away would fail to merge again.
	const items = (duplicates.items ?? []).filter((p) => validPair(p) && byPath.has(p.a) && byPath.has(p.b));
	const dropPair = (p) => setDuplicates({ ...duplicates, items: items.filter((x) => !(x.a === p.a && x.b === p.b)) });

	// Checked once on its own; the card only shows when there is a pair to merge.
	useEffect(() => {
		if (duplicates.at) return;
		requests.run("find-duplicates", "find-duplicates", {}, {
			label: "Find duplicates",
			done: (out) => setDuplicates({ at: new Date().toISOString(), items: Array.isArray(out) ? out.filter(validPair) : [] }),
		});
	}, []);

	const drawDuplicates = (el) => {
		if (!items.length) return;
		const c = card(el, { title: "Possible duplicate meetings", icon: "copy" });
		table(c.body, {
			rows: items,
			columns: [
				{ key: "date", title: "Date", fit: true, cell: (p) => dayLabel(dayOf(byPath.get(p.a)?.fm?.[s.meetingDateField]) || dayOf(byPath.get(p.b)?.fm?.[s.meetingDateField])) },
				{ key: "meetings", title: "Meetings", cell: (p, td) => { link(td, titleOf(p.a), p.a); td.append(" / "); link(td, titleOf(p.b), p.b); } },
				{ key: "why", title: "Why", cell: (p) => [p.reason, Number.isFinite(p.score) ? `${Math.round(p.score * 100)}%` : ""].filter(Boolean).join(" · ") },
			],
			actions: (p, cell) => {
				const key = `pair:${p.a}|${p.b}`;
				const busy = requests.busy.has(key);
				actionButton(cell, { text: "Merge", busyText: "Merging…", variant: "primary", busy, onClick: () => requests.run(key, "merge-meetings", { a: p.a, b: p.b }, {
					label: "Merge", done: () => { dropPair(p); notice(`Merged into ${titleOf(p.a)}`, { kind: "success" }); refresh(); },
				}) });
				actionButton(cell, { text: "Keep separate", busy, onClick: () => requests.run(key, "keep-separate", { a: p.a, b: p.b }, {
					label: "Keep separate", done: () => { dropPair(p); notice("Kept as separate meetings"); },
				}) });
			},
		});
	};

	const parts = splitParts(meetings.notes, s, ymd(addDays(new Date(), -s.partsDays)));

	const drawParts = (el) => {
		if (meetings.loading || !parts.length) return; // the card is only there when there is a pair to combine
		const c = card(el, { title: "Recorded in two parts", icon: "split" });
		table(c.body, {
			rows: parts,
			columns: [
				{ key: "date", title: "Date", fit: true, cell: (p) => dayLabel(p.date) },
				{ key: "part", title: "Second recording", cell: (p, td) => { link(td, p.title, p.path); } },
				{ key: "first", title: "Of", cell: (p, td) => { if (p.firstPath) link(td, p.firstTitle, p.firstPath); else return p.firstTitle; } },
			],
			actions: (p, cell) => {
				const key = `part:${p.path}`;
				const busy = requests.busy.has(key);
				actionButton(cell, { text: "Combine", busyText: "Combining…", variant: "primary", busy, onClick: () => requests.run(key, "combine-parts", { path: p.path }, {
					label: "Combine", done: () => { notice(`Combined into ${p.firstTitle}`, { kind: "success" }); refresh(); },
				}) });
				actionButton(cell, { text: "Keep separate", busy, onClick: () => requests.run(key, "keep-separate", { a: p.firstPath, b: p.path }, {
					label: "Keep separate", done: () => { notice("Kept as separate meetings"); refresh(); },
				}) });
			},
		});
	};

	return (
		<div class="home-page">
			<Kit draw={drawDuplicates} deps={[duplicates, meetings.notes, requests.busy]} />
			<Kit draw={drawDrafts} deps={[emails.notes, chats.notes, emails.loading, chats.loading, emails.error, chats.error, requests.busy]} />
			<Kit draw={drawParts} deps={[parts.map((p) => p.path).join("\n"), meetings.loading, requests.busy]} />
		</div>
	);
}
