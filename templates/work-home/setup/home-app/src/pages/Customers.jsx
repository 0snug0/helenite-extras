// Customers: the accounts met in a window (the route's `range`: last week and this week, or the last month), one row per
// account with its account note, the vault's own extra columns (the customerColumns setting) and each meeting.
import { useMemo } from "preact/hooks";
import { card, emptyState, errorState, loadingState, segmented, table, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { dateLabel, rangeStart, ymd } from "../lib/dates.js";
import { accountNote, accountsMet, parseColumns } from "../lib/meetings.js";

export default function Customers() {
	const { api, s, route, go, data } = useApp();
	const { meetings, accounts } = data;
	const range = route.range === "month" ? "month" : "week";
	const columns = useMemo(() => parseColumns(s.customerColumns), [s.customerColumns]);
	const rows = useMemo(() => {
		const today = new Date();
		return accountsMet(meetings.notes, s, { start: rangeStart(range, today), end: ymd(today), columns });
	}, [meetings.notes, s, range, columns]);
	const open = (path) => api.workspace.openNote(path);

	const draw = (el) => {
		const c = card(el, { title: range === "month" ? "Accounts met in the last month" : "Accounts met last week and this week", icon: "building-2" });
		const bar = toolbar(c.head, { label: "Customers" });
		segmented(bar, { label: "Window", options: [{ value: "week", text: "Week" }, { value: "month", text: "Month" }], value: range, onChange: (v) => go({ page: "customers", range: v }) });
		if (meetings.loading) { loadingState(c.body, "Reading meetings…"); return; }
		if (meetings.error) { errorState(c.body, `Could not read ${s.meetingsFolder}: ${meetings.error.message ?? meetings.error}`, meetings.refresh, { variant: "inline" }); return; }
		if (!rows.length) { emptyState(c.body, `No meeting in this window has an ${s.accountField} field.`, { variant: "inline" }); return; }
		table(c.body, {
			rows,
			columns: [
				{ key: "account", title: "Account", cell: (r, td) => {
					const note = accountNote(accounts.notes, r.account);
					if (!note) return r.account;
					actionButton(td, { text: r.account, variant: "link", onClick: () => open(note.path) });
				} },
				...columns.map((col) => ({ key: `x:${col.label}`, title: col.label, cell: (r) => r.extra[col.label] ?? "" })),
				{ key: "meetings", title: "Meetings", cell: (r, td) => {
					r.meetings.forEach((m, i) => {
						if (i) td.append(", ");
						const b = actionButton(td, { text: dateLabel(m.date), variant: "link", onClick: () => open(m.path) });
						b.el.title = m.title;
					});
				} },
				{ key: "count", title: "", fit: true, align: "end", cell: (r) => String(r.meetings.length) },
			],
		});
	};

	return (
		<div class="home-page">
			<Kit draw={draw} deps={[rows, accounts.notes, range, meetings.loading, meetings.error]} />
		</div>
	);
}
