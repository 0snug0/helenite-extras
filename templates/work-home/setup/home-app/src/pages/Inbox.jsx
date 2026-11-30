// Inbox: the email notes a mail triage writes, by status (the route's `status`, changed in place: a filter is not a
// new screen), highest priority first, and a Triage now button that asks the bridge to run the triage again.
import { useMemo } from "preact/hooks";
import { badge, card, emptyState, errorState, loadingState, notice, segmented, table, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { inboxOf, inboxStatuses } from "../lib/lists.js";

const TONE = { high: "danger", medium: "warning", low: "default" };
const when = (ms) => (Number.isFinite(ms) && ms ? new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Inbox() {
	const { api, s, route, go, data, requests, refresh } = useApp();
	const { emails } = data;
	const statuses = useMemo(() => inboxStatuses(emails.notes, s), [emails.notes, s]);
	const status = route.status === "all" || statuses.some((x) => x.status === route.status) ? route.status : "open";
	const rows = useMemo(() => inboxOf(emails.notes, s, status), [emails.notes, s, status]);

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
			onRowClick: (r) => api.workspace.openNote(r.path),
			columns: [
				{ key: "priority", title: "", fit: true, cell: (r, td) => { if (r.priority) badge(td, cap(r.priority), TONE[r.priority] ?? "default"); } },
				{ key: "received", title: "Received", fit: true, cell: (r) => when(r.received) },
				{ key: "subject", title: "Email", cell: (r) => r.subject },
				{ key: "from", title: "From", truncate: true, cell: (r) => r.from },
				{ key: "reason", title: "Why it needs you", cell: (r) => r.reason },
			],
		});
	};

	return (
		<div class="home-page">
			<Kit draw={draw} deps={[rows, statuses, status, emails.loading, emails.error, requests.busy]} />
		</div>
	);
}
