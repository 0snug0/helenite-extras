// One customer's page (the route's `account`, with `view: "account"`): who they are, where the deal stands (the
// Salesforce block of the newest meeting note), the meeting log with what is coming, and the prep notes. It replaces
// opening the account's markdown note, whose dashboard needs a plugin Helenite does not run.
import { useEffect, useMemo, useState } from "preact/hooks";
import { badge, card, emptyState, keyValue, statTiles, table } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { dateLabel, dayOf, ymd } from "../lib/dates.js";
import { salesforceBlock } from "../lib/salesforce.js";
import { accountNote, accountStatus, isMeeting, meetingTitle, parseColumns } from "../lib/meetings.js";

const first = (v) => (Array.isArray(v) ? v[0] : v);
const text = (v) => String(first(v) ?? "").trim();

const statusTone = (status) => (/^(active|won|customer)$/i.test(status) ? "accent" : /^(inactive|closed|churned|lost)$/i.test(status) ? "default" : "danger");

export default function Account() {
	const { api, s, route, go, data } = useApp();
	const { meetings, accounts } = data;
	const name = String(route.account ?? "");
	const columns = useMemo(() => parseColumns(s.customerColumns), [s.customerColumns]);
	const note = accountNote(accounts.notes, name);
	const status = accountStatus(note, s);
	const today = ymd(new Date());

	const log = useMemo(() => meetings.notes
		.filter((n) => isMeeting(n, s) && text(n.fm?.[s.accountField]) === name && dayOf(n.fm?.[s.meetingDateField]))
		.map((n) => ({ path: n.path, date: dayOf(n.fm[s.meetingDateField]), title: meetingTitle(n, s), fm: n.fm }))
		.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)), [meetings.notes, s, name]);
	const upcoming = log.filter((m) => m.date > today).reverse();
	const past = log.filter((m) => m.date <= today);
	const newest = past[0] ?? log[0] ?? null;
	const extra = (label) => { const col = columns.find((c) => c.label === label); return col ? log.map((m) => text(m.fm?.[col.field])).find(Boolean) ?? "" : ""; };
	const prep = useMemo(() => accounts.notes
		.filter((n) => text(n.fm?.[s.typeField]).toLowerCase() === String(s.prepType).toLowerCase() && text(n.fm?.["SF-Account"]) === name)
		.map((n) => ({ path: n.path, date: dayOf(n.fm?.[s.meetingDateField]), title: text(n.fm?.[s.prepMeetingField]) || n.basename }))
		.sort((a, b) => b.date.localeCompare(a.date)), [accounts.notes, s, name]);

	const [sf, setSf] = useState([]);
	useEffect(() => {
		let on = true;
		setSf([]);
		if (newest) Promise.resolve(api.vault.read(newest.path)).then((t) => on && setSf(salesforceBlock(t)), () => {});
		return () => { on = false; };
	}, [api, newest?.path]);

	const back = () => go({ page: "customers", range: route.range === "month" ? "month" : "week" });
	const open = (path) => go({ page: "customers", range: route.range === "month" ? "month" : "week", view: "meeting", path, account: name });
	const openMarkdown = (path) => api.workspace.openNote(path);
	const sfAccount = sf.find((r) => /^account$/i.test(r.label));
	const sfOpp = sf.filter((r) => /^opportunit/i.test(r.label));

	const drawHeader = (el) => {
		const c = card(el, { title: name || "Customer", icon: "building-2" });
		actionButton(c.head, { text: "All customers", icon: "arrow-left", onClick: back });
		const tags = c.body.ownerDocument.createElement("div");
		tags.classList.add("home-cust-badges");
		c.body.append(tags);
		if (status) badge(tags, status, statusTone(status));
		const type = extra("Type") || text(newest?.fm?.["SF-Account-Type"]);
		if (type) badge(tags, type);
		statTiles(c.body, [
			{ value: String(past.length), label: "meetings logged" },
			{ value: past[0] ? dateLabel(past[0].date) : "—", label: "last met" },
			{ value: upcoming[0] ? dateLabel(upcoming[0].date) : "None", label: "next meeting", title: upcoming[0]?.title },
		]);
		const row = c.body.ownerDocument.createElement("div");
		row.classList.add("home-cust-actions");
		c.body.append(row);
		if (sfAccount?.url) actionButton(row, { text: "Open in Salesforce", icon: "external-link", variant: "primary", onClick: () => api.workspace.openUrl(sfAccount.url) });
		if (note) actionButton(row, { text: "Open markdown note", onClick: () => openMarkdown(note.path) });
	};

	const drawDeal = (el) => {
		const c = card(el, { title: "Deal", icon: "briefcase" });
		const rows = [];
		const ae = extra("AE") || text(newest?.fm?.["SF-Opp-Owner"]) || text(newest?.fm?.["SF-Account-Owner"]);
		if (ae) rows.push({ key: "AE", value: ae });
		for (const col of columns) if (!["AE", "Type"].includes(col.label)) rows.push({ key: col.label, value: extra(col.label), empty: "—" });
		if (sfAccount?.rest) rows.push({ key: "Account", value: sfAccount.rest });
		for (const o of sfOpp) rows.push({ key: o.label, value: [o.name, o.rest].filter(Boolean).join(" · ") });
		if (!rows.length) { emptyState(c.body, "Nothing from Salesforce on this account yet.", { variant: "inline" }); return; }
		keyValue(c.body, rows);
		for (const o of sfOpp) if (o.url) actionButton(c.body, { text: `Open ${o.name}`, variant: "link", onClick: () => api.workspace.openUrl(o.url) });
	};

	const drawLog = (el) => {
		const c = card(el, { title: "Meetings", icon: "calendar" });
		if (!log.length) { emptyState(c.body, `No meeting note carries ${name}.`, { variant: "inline" }); return; }
		table(c.body, {
			rows: [...upcoming, ...past],
			fixed: true,
			onRowClick: (m) => open(m.path),
			columns: [
				{ key: "date", title: "Date", width: "9rem", cell: (m) => dateLabel(m.date) },
				{ key: "title", title: "Meeting", cell: (m, td) => { td.classList.add("home-cust-trunc"); td.title = m.title; td.textContent = m.title; } },
				{ key: "when", title: "", width: "6rem", align: "end", cell: (m, td) => { if (m.date > today) badge(td, "Upcoming", "accent"); } },
			],
		});
	};

	const drawPrep = (el) => {
		const c = card(el, { title: "Prep notes", icon: "sparkles" });
		if (!prep.length) { emptyState(c.body, "No prep notes yet.", { variant: "inline" }); return; }
		for (const p of prep) {
			const b = actionButton(c.body, { text: `${p.date ? dateLabel(p.date) : "Undated"} · ${p.title}`, variant: "link", onClick: () => open(p.path) });
			b.el.title = p.path;
			b.el.classList.add("home-cust-trunc");
		}
	};

	return (
		<div class="home-page">
			<Kit draw={drawHeader} deps={[name, status, past.length, upcoming.length, newest?.path, sfAccount?.url, columns, !!note]} />
			<div class="home-cust has-detail">
				<Kit class="home-main" draw={drawLog} deps={[log, name]} />
				<div class="home-cust-detail home-cust-stack">
					<Kit draw={drawDeal} deps={[sf, columns, newest?.path, name]} />
					<Kit draw={drawPrep} deps={[prep, name]} />
				</div>
			</div>
		</div>
	);
}
