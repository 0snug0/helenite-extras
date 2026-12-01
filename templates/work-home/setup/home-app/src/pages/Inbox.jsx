// Inbox: the email notes a mail triage writes, by status (the route's `status`, changed in place: a filter is not a
// new screen), highest priority first. The list is on the left and the chosen email on the right (lib/itemviews.js);
// "Review one by one" steps through them with keys, and Triage now asks the bridge to run the triage again.
import { useEffect, useMemo, useRef } from "preact/hooks";
import { card, emptyState, errorState, loadingState, notice, segmented, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { archiveDue } from "../lib/emaillinks.js";
import { inboxOf, inboxStatuses } from "../lib/lists.js";
import { cap, inboxSplit, triage } from "../lib/itemviews.js";

export default function Inbox() {
	const { api, s, route, go, data, requests, refresh } = useApp();
	const { emails } = data;
	const statuses = useMemo(() => inboxStatuses(emails.notes, s), [emails.notes, s]);
	const status = route.status === "all" || statuses.some((x) => x.status === route.status) ? route.status : "open";
	const rows = useMemo(() => inboxOf(emails.notes, s, status), [emails.notes, s, status]);
	const stepping = route.view === "triage";
	const at = Math.max(0, parseInt(route.i, 10) || 0);

	const setStatus = async (r, a) => {
		try {
			await api.notes.update(r.path, { [s.statusField]: a.status });
			notice(`${a.done}: ${r.subject}`, { kind: "success" });
			emails.refresh();
		} catch (e) { notice(`Could not update the email: ${e?.message ?? e}`, { kind: "error" }); }
	};

	// "Running a few minutes late" mail needs nothing from you: an hour after it arrived it is archived.
	const swept = useRef(new Set());
	useEffect(() => {
		if (emails.loading || emails.error) return undefined;
		const sweep = async () => {
			const byPath = new Map(emails.notes.map((n) => [n.path, n]));
			const due = inboxOf(emails.notes, s, "open").filter((r) => !swept.current.has(r.path) && archiveDue(r, byPath.get(r.path)?.fm));
			for (const r of due) swept.current.add(r.path);
			if (!due.length) return;
			try {
				for (const r of due) await api.notes.update(r.path, { [s.statusField]: "archived" });
				notice(due.length === 1 ? `Archived a late notice: ${due[0].subject}` : `Archived ${due.length} late notices`, { kind: "success" });
				emails.refresh();
			} catch (e) { notice(`Could not archive late notices: ${e?.message ?? e}`, { kind: "error" }); }
		};
		sweep();
		const t = setInterval(sweep, 60_000);
		return () => clearInterval(t);
	}, [emails.notes, emails.loading, emails.error, s]);

	const draw = (el) => {
		const byPath = new Map(emails.notes.map((n) => [n.path, n]));
		if (stepping && !emails.loading && !emails.error) {
			return triage(el, { api, rows, byPath, idx: at, go, status, act: setStatus, exit: () => go({ page: "inbox", status }) });
		}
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
		actionButton(bar, { text: "Review one by one", icon: "list-checks", onClick: () => go({ page: "inbox", view: "triage", status, i: "0" }) });
		if (emails.loading) { loadingState(c.body, "Reading email notes…"); return; }
		if (emails.error) { errorState(c.body, `Could not read ${s.emailFolder}: ${emails.error.message ?? emails.error}`, emails.refresh, { variant: "inline" }); return; }
		if (!rows.length) { emptyState(c.body, status === "open" ? "Nothing is waiting on you." : `No email is ${status}.`, { variant: "inline" }); return; }
		return inboxSplit(c.body, { api, s, rows, byPath, itemId: route.item, status, go, act: setStatus });
	};

	return (
		<div class="home-page">
			<Kit draw={draw} deps={[rows, statuses, status, emails.loading, emails.error, requests.busy, stepping, at, route.item]} />
		</div>
	);
}
