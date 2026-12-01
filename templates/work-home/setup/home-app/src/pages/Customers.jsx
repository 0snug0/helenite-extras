// Customers: the accounts met in a window (the route's `range`: last week and this week, or the last month), one row per
// account: its status, last and next meeting and the vault's own extra columns (the customerColumns setting). A summary
// strip sits above the table. Clicking a row opens the account's detail beside the table (the route's `account`, so
// Back and Forward move between them); closing it brings the full table back.
import { useMemo, useState } from "preact/hooks";
import { badge, button, card, emptyState, errorState, keyValue, loadingState, sectionHeading, segmented, statTiles, table, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp, useStored } from "../ui.jsx";
import { attachResize, widthsFor } from "../lib/colresize.js";
import { addDays, dateLabel, rangeStart, ymd } from "../lib/dates.js";
import Account from "./Account.jsx";
import Meeting from "./Meeting.jsx";
import { accountNote, accountStatus, accountsMet, nextMeetings, parseColumns } from "../lib/meetings.js";

const NEXT_DAYS = 90;

/** The badge tone of a status: active is calm, a closed or inactive account is plain, anything else asks for a look. */
const statusTone = (status) => (/^(active|won|customer)$/i.test(status) ? "accent" : /^(inactive|closed|churned|lost)$/i.test(status) ? "default" : "danger");

/** A cell of two lines: the value, and a muted line under it (an empty one keeps every row the same height). */
function twoLines(td, primary, secondary = "", tone) {
	td.classList.add("home-cust-cell");
	const a = td.ownerDocument.createElement("div");
	a.classList.add("home-cust-l1");
	a.textContent = primary;
	const b = td.ownerDocument.createElement("div");
	b.classList.add("home-cust-l2");
	if (typeof secondary === "function") secondary(b);
	else b.textContent = secondary;
	td.append(a, b);
	td.title = [primary, typeof secondary === "string" ? secondary : ""].filter(Boolean).join(" · ");
	if (tone) a.dataset.tone = tone;
}

export default function Customers() {
	const { route } = useApp();
	if (route.view === "meeting" && route.path) return <Meeting />;
	return route.view === "account" && route.account ? <Account /> : <CustomerList />;
}

function CustomerList() {
	const { api, s, route, go, data } = useApp();
	const { meetings, accounts } = data;
	const range = route.range === "month" ? "month" : "week";
	const selected = route.account ? String(route.account) : "";
	const [sort, setSort] = useState({ key: "last", dir: "desc" });
	const [saved, setSaved] = useStored(api, "customerColumnWidths", {});
	const columns = useMemo(() => parseColumns(s.customerColumns), [s.customerColumns]);
	const rows = useMemo(() => {
		const now = new Date();
		const met = accountsMet(meetings.notes, s, { start: rangeStart(range, now), end: ymd(now), columns });
		const next = nextMeetings(meetings.notes, s, ymd(addDays(now, 1)), ymd(addDays(now, NEXT_DAYS)));
		return met.map((r) => {
			const note = accountNote(accounts.notes, r.account);
			return { ...r, note, status: accountStatus(note, s), next: next.get(r.account) ?? null };
		});
	}, [meetings.notes, accounts.notes, s, range, columns]);
	const sorted = useMemo(() => {
		const val = { account: (r) => r.account.toLowerCase(), status: (r) => r.status.toLowerCase(), last: (r) => r.meetings[0].date, next: (r) => r.next?.date ?? "9999", count: (r) => r.meetings.length };
		const get = val[sort.key] ?? val.last;
		const sign = sort.dir === "asc" ? 1 : -1;
		return [...rows].sort((a, b) => (get(a) < get(b) ? -sign : get(a) > get(b) ? sign : 0) || a.account.localeCompare(b.account));
	}, [rows, sort]);
	const current = selected ? rows.find((r) => r.account === selected) ?? null : null;
	const open = (path) => go({ page: "customers", range, view: "meeting", path, ...(selected ? { account: selected } : {}) });
	const pick = (key) => setSort((p) => (p.key === key ? { key, dir: p.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "last" || key === "count" ? "desc" : "asc" }));

	const drawTable = (el) => {
		const c = card(el, { title: range === "month" ? "Accounts met in the last month" : "Accounts met last week and this week", icon: "building-2" });
		const bar = toolbar(c.head, { label: "Customers" });
		segmented(bar, { label: "Window", options: [{ value: "week", text: "Week" }, { value: "month", text: "Month" }], value: range, onChange: (v) => go({ page: "customers", range: v }) });
		if (meetings.loading) { loadingState(c.body, "Reading meetings…"); return; }
		if (meetings.error) { errorState(c.body, `Could not read ${s.meetingsFolder}: ${meetings.error.message ?? meetings.error}`, meetings.refresh, { variant: "inline" }); return; }
		if (!rows.length) { emptyState(c.body, `No meeting in this window has an ${s.accountField} field.`, { variant: "inline" }); return; }
		const total = rows.reduce((n, r) => n + r.meetings.length, 0);
		const quiet = rows.filter((r) => !r.next).length;
		statTiles(c.body, [
			{ value: String(rows.length), label: "accounts met" },
			{ value: String(total), label: "meetings" },
			{ value: String(quiet), label: "with nothing next", title: `No meeting booked in the next ${NEXT_DAYS} days` },
		]);
		const wide = !current;
		const keys = ["account", "last", "next", ...(wide ? columns.map((col) => `x:${col.label}`) : [])];
		const defaults = { account: 300, last: 200, next: 200 };
		const px = widthsFor(keys, saved, defaults, 150);
		const t = table(c.body, {
			rows: sorted,
			sort,
			onSort: pick,
			fixed: true,
			minWidth: "0px",
			className: "home-cust-table",
			onRowClick: (r) => go(r.account === selected ? { page: "customers", range } : { page: "customers", range, account: r.account }),
			rowData: (r) => ({ selected: r.account === selected ? "true" : "false" }),
			columns: [
				{ key: "account", title: "Account", sortable: true, width: `${px.account}px`, cell: (r, td) => twoLines(td, r.account, (b) => {
					if (r.status) badge(b, r.status, statusTone(r.status));
					b.append(`${r.status ? " " : ""}${r.meetings.length} ${r.meetings.length === 1 ? "meeting" : "meetings"}`);
				}) },
				{ key: "last", title: "Last", sortable: true, width: `${px.last}px`, cell: (r, td) => twoLines(td, dateLabel(r.meetings[0].date), r.meetings[0].title) },
				{ key: "next", title: "Next", sortable: true, width: `${px.next}px`, cell: (r, td) => (r.next ? twoLines(td, dateLabel(r.next.date), r.next.title) : twoLines(td, "None", "Nothing booked")) },
				...(wide ? columns.map((col) => ({ key: `x:${col.label}`, title: col.label, width: `${px[`x:${col.label}`]}px`, cell: (r, td) => twoLines(td, r.extra[col.label] ?? "", "") })) : []),
			],
		});
		attachResize(t.el, px, defaults, (next) => setSaved({ ...saved, ...next }));
	};

	const drawDetail = (el) => {
		if (!current) return;
		const c = card(el, { title: current.account, icon: "building-2" });
		button(c.head, { variant: "icon", icon: "x", label: "Close detail", onClick: () => go({ page: "customers", range }) });
		if (current.status) {
			const tags = c.body.ownerDocument.createElement("div");
			tags.classList.add("home-cust-badges");
			c.body.append(tags);
			badge(tags, current.status, statusTone(current.status));
		}
		keyValue(c.body, [
			{ key: "Last", value: dateLabel(current.meetings[0].date) },
			{ key: "Next", value: current.next ? `${dateLabel(current.next.date)} · ${current.next.title}` : "", empty: "None booked" },
			...columns.map((col) => ({ key: col.label, value: current.extra[col.label] ?? "", empty: "—" })),
		]);
		sectionHeading(c.body, { level: 4, title: "Meetings", extra: String(current.meetings.length) });
		const list = c.body.ownerDocument.createElement("div");
		list.classList.add("home-cust-meetings");
		c.body.append(list);
		for (const m of current.meetings) {
			const b = actionButton(list, { text: `${dateLabel(m.date)} · ${m.title}`, variant: "link", onClick: () => open(m.path) });
			b.el.title = m.path;
		}
		const row = c.body.ownerDocument.createElement("div");
		row.classList.add("home-cust-actions");
		c.body.append(row);
		if (current.next) actionButton(row, { text: "Open next meeting", onClick: () => open(current.next.path) });
		actionButton(row, { text: "Open account page", variant: "primary", onClick: () => go({ page: "customers", range, view: "account", account: current.account }) });
	};

	return (
		<div class="home-page">
			<div class={`home-cust${current ? " has-detail" : ""}`}>
				<Kit class="home-main" draw={drawTable} deps={[sorted, sort, saved, columns, range, selected, !!current, meetings.loading, meetings.error]} />
				{current && <Kit class="home-cust-detail" draw={drawDetail} deps={[current, columns, range]} />}
			</div>
		</div>
	);
}
