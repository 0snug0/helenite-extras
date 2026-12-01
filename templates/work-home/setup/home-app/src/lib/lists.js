// The Follow-ups and Inbox lists, from the notes a mail and chat triage writes. Field names come from the settings.
import { dayOf, timeOf } from "./dates.js";

const first = (v) => (Array.isArray(v) ? v[0] : v);
const text = (v) => String(first(v) ?? "").trim();
const lower = (v) => text(v).toLowerCase();
const statusOf = (n, s) => lower(n.fm?.[s.statusField]) || "open";

/**
 * Follow-up drafts waiting to be sent: email notes of the compose kind (status open or drafted) and chat notes (status
 * open), soonest due first: `[{ path, kind: "email"|"chat", title, to, due, status, source }]`.
 */
export function draftsOf(emailNotes, chatNotes, s) {
	const rows = [];
	for (const n of emailNotes) {
		if (lower(n.fm?.[s.typeField]) !== lower(s.emailType) || lower(n.fm?.[s.kindField]) !== lower(s.composeKind)) continue;
		const status = statusOf(n, s);
		if (status !== "open" && status !== "drafted") continue;
		const to = n.fm?.[s.emailToField];
		rows.push({
			path: n.path, kind: "email", title: text(n.fm?.[s.draftTitleField]) || text(n.fm?.[s.subjectField]) || n.basename,
			to: Array.isArray(to) ? to.join(", ") : text(to), due: dayOf(n.fm?.[s.dueField]), status, source: text(n.fm?.[s.sourceField]),
		});
	}
	for (const n of chatNotes) {
		if (lower(n.fm?.[s.typeField]) !== lower(s.chatType)) continue;
		const status = statusOf(n, s);
		if (status !== "open") continue;
		rows.push({
			path: n.path, kind: "chat", title: text(n.fm?.[s.draftTitleField]) || n.basename, to: text(n.fm?.[s.chatToField]),
			due: dayOf(n.fm?.[s.dueField]), status, source: text(n.fm?.[s.sourceField]),
		});
	}
	return rows.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || a.title.localeCompare(b.title));
}

const RANK = { high: 0, medium: 1, low: 2 };

/**
 * Email notes to triage (not the compose kind), filtered by status ("all" for every one), by priority and then newest
 * first: `[{ path, subject, from, received, priority, status, reason }]`.
 */
export function inboxOf(notes, s, status = "open") {
	return notes
		.filter((n) => lower(n.fm?.[s.typeField]) === lower(s.emailType) && lower(n.fm?.[s.kindField]) !== lower(s.composeKind))
		.map((n) => ({
			path: n.path, subject: text(n.fm?.[s.subjectField]) || n.basename, from: text(n.fm?.[s.fromField]),
			received: timeOf(n.fm?.[s.receivedField]), priority: lower(n.fm?.[s.priorityField]),
			status: statusOf(n, s), reason: text(n.fm?.[s.reasonField]),
		}))
		.filter((r) => status === "all" || r.status === status)
		.sort((a, b) => (RANK[a.priority] ?? 3) - (RANK[b.priority] ?? 3) || (b.received || 0) - (a.received || 0));
}

/** The statuses present in the email notes to triage, with counts, open first: `[{ status, count }]`. */
export function inboxStatuses(notes, s) {
	const counts = new Map();
	for (const r of inboxOf(notes, s, "all")) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
	if (!counts.has("open")) counts.set("open", 0);
	return [...counts].map(([status, count]) => ({ status, count })).sort((a, b) => (a.status === "open" ? -1 : b.status === "open" ? 1 : a.status.localeCompare(b.status)));
}

/** The message between a chat draft's `<!-- BEGIN ... MESSAGE -->` and `<!-- END ... MESSAGE -->` lines, or "". */
export function draftMessage(body) {
	const m = /<!--\s*BEGIN [A-Z ]*?(?:MESSAGE|REPLY)\s*-->([\s\S]*?)<!--\s*END [A-Z ]*?(?:MESSAGE|REPLY)\s*-->/.exec(String(body ?? ""));
	return m ? m[1].trim() : "";
}
