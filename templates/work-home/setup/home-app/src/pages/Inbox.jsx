// Inbox: the email notes a mail triage writes, by status (the route's `status`, changed in place: a filter is not a
// new screen), highest priority first, and a Triage now button that asks the bridge to run the triage again.
import { useMemo } from "preact/hooks";
import { card, emptyState, errorState, loadingState, notice, segmented, statusDot, table, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { inboxOf, inboxStatuses } from "../lib/lists.js";

const TONE = { high: "danger", medium: "warning", low: "default" };
const when = (ms) => (Number.isFinite(ms) && ms ? new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const ACTIONS = [
	{ status: "archived", text: "Archive", icon: "archive", done: "Archived" },
	{ status: "spam", text: "Spam", icon: "shield-alert", done: "Marked as spam" },
	{ status: "dismissed", text: "Dismiss", icon: "x", done: "Dismissed" },
];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Inbox() {
	const { api, s, route, go, data, requests, refresh } = useApp();
	const { emails } = data;
	const statuses = useMemo(() => inboxStatuses(emails.notes, s), [emails.notes, s]);
	const status = route.status === "all" || statuses.some((x) => x.status === route.status) ? route.status : "open";
	const rows = useMemo(() => inboxOf(emails.notes, s, status), [emails.notes, s, status]);

	const setStatus = async (r, a) => {
		try {
			await api.notes.update(r.path, { [s.statusField]: a.status });
			notice(`${a.done}: ${r.subject}`, { kind: "success" });
			emails.refresh();
		} catch (e) { notice(`Could not update the email: ${e?.message ?? e}`, { kind: "error" }); }
	};

	const draw = (el) => {
		const c = card(el, { title: "Email to triage", icon: "mail" });
		const bar = toolbar(c.head, { label: "Inbox" });
		segmented(bar, {
			label: "Status",
			options: [...statuses.map((x) => ({ value: x.status, text: `${cap(x.status)} (${x.count})` })), { value: "all", text: "All" }],
			value: status,
			onChange: (v) => go({ page: "inbox", status: v }, { replace: true }),
		});
		actionButton(bar, { text: "Triage now", busyText: "Triaging…", busy: requests.busy.has("triage"), onClick: () => requests.run("triage", "triage", {}, {
			label: "Triage", done: (out) => { notice(typeof out === "string" && out ? out : "Triage finished", { kind: "success" }); refresh(); },
		}) });
		if (emails.loading) { loadingState(c.body, "Reading email notes…"); return; }
		if (emails.error) { errorState(c.body, `Could not read ${s.emailFolder}: ${emails.error.message ?? emails.error}`, emails.refresh, { variant: "inline" }); return; }
		if (!rows.length) { emptyState(c.body, status === "open" ? "Nothing is waiting on you." : `No email is ${status}.`, { variant: "inline" }); return; }
		table(c.body, {
			rows,
			columns: [
				{ key: "priority", title: "", fit: true, cell: (r, td) => { if (r.priority) statusDot(td, TONE[r.priority] ?? "default", `${cap(r.priority)} priority`); } },
				{ key: "received", title: "Received", fit: true, cell: (r) => when(r.received) },
				{ key: "subject", title: "Email", cell: (r, td) => { actionButton(td, { text: r.subject, variant: "link", onClick: () => api.workspace.openNote(r.path) }); } },
				{ key: "from", title: "From", truncate: true, cell: (r) => r.from },
				{ key: "reason", title: "Why it needs you", cell: (r) => r.reason },
			],
			actions: (r, cell) => {
				for (const a of ACTIONS) if (r.status !== a.status) actionButton(cell, { variant: "icon", icon: a.icon, label: a.text, onClick: () => setStatus(r, a) });
			},
		});
	};

	return (
		<div class="home-page">
			<Kit draw={draw} deps={[rows, statuses, status, emails.loading, emails.error, requests.busy]} />
		</div>
	);
}
