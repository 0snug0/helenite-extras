// Today: the schedule (one day or its week, both in the route so Back and Forward walk them), a Prep button and the
// meeting note for each meeting, hide and unhide, the "Needs you" card and this week's numbers.
import { useMemo, useState } from "preact/hooks";
import { card, emptyState, errorState, listRow, loadingState, notice, segmented, statTiles, table, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { addDays, clockLabel, dayLabel, isoWeek, parseYmd, startOfWeek, ymd } from "../lib/dates.js";
import { hide, isHidden, unhide, weekOf } from "../lib/schedule.js";
import { accountsMet, matchMeeting, meetingsBetween } from "../lib/meetings.js";

const timeText = (ev) => (ev.allDay ? "All day" : ev.end ? `${clockLabel(ev.start)} – ${clockLabel(ev.end)}` : clockLabel(ev.start));

export default function Today() {
	const { api, s, route, go, data, hidden, setHidden, requests, counts, refresh } = useApp();
	const [showHidden, setShowHidden] = useState(false);
	const todayDate = ymd(new Date());
	const view = route.view === "week" ? "week" : "day";
	const date = parseYmd(route.date) ? route.date : todayDate;
	const monday = startOfWeek(parseYmd(date));
	const { schedule, meetings, reviews } = data;

	const days = useMemo(() => (view === "week"
		? weekOf(schedule.days, monday)
		: [schedule.days.find((d) => d.date === date) ?? { date, events: [] }]), [schedule.days, view, date]); // eslint-disable-line react-hooks/exhaustive-deps

	// The meeting note of each shown event, matched once per data change.
	const notes = useMemo(() => {
		const out = new Map();
		for (const d of days) for (const ev of d.events) out.set(ev.id, matchMeeting(ev, meetings.notes, s));
		return out;
	}, [days, meetings.notes, s]);

	const hiddenCount = days.reduce((n, d) => n + d.events.filter((ev) => isHidden(ev, hidden)).length, 0);
	const step = view === "week" ? 7 : 1;
	const move = (n) => go({ page: "today", view, date: ymd(addDays(parseYmd(date), n * step)) });

	// The matched meeting note supplies what the schedule may lack: the event id and the account.
	const prep = (ev) => {
		const n = notes.get(ev.id);
		const eventId = (ev.source === "json" ? ev.id : "") || String(n?.fm?.[s.eventIdField] ?? "").trim();
		const account = String(n?.fm?.[s.accountField] ?? "").trim();
		return requests.run(`prep:${ev.id}`, "prep", { eventId, title: ev.title, date: ev.date, start: ev.start, ...(account ? { account } : {}), ...(n?.path ? { meeting: n.path } : {}) }, {
		label: "Prep",
		done: (out) => {
			const path = typeof out === "string" ? out : out?.path;
			notice(path ? `Prep is ready: ${path.split("/").pop()}` : `Prep is ready for ${ev.title}`, { kind: "success" });
			if (path) api.workspace.openNote(path);
			refresh();
		},
	});
	};

	const drawSchedule = (el) => {
		const title = view === "week" ? `Schedule · week of ${dayLabel(ymd(monday))}` : `Schedule · ${dayLabel(date)}${date === todayDate ? " (today)" : ""}`;
		const c = card(el, { title, icon: "calendar" });
		const bar = toolbar(c.head, { label: "Schedule" });
		actionButton(bar, { variant: "icon", icon: "chevron-left", label: view === "week" ? "Previous week" : "Previous day", onClick: () => move(-1) });
		actionButton(bar, { text: "Today", onClick: () => go({ page: "today", view }), variant: date === todayDate ? "link" : undefined });
		actionButton(bar, { variant: "icon", icon: "chevron-right", label: view === "week" ? "Next week" : "Next day", onClick: () => move(1) });
		segmented(bar, { label: "Show", options: [{ value: "day", text: "Day" }, { value: "week", text: "Week" }], value: view, onChange: (v) => go({ page: "today", view: v, date }) });
		if (hiddenCount || showHidden) {
			const t = actionButton(bar, { text: showHidden ? "Hide hidden" : `Show hidden (${hiddenCount})`, onClick: () => setShowHidden(!showHidden) });
			t.setPressed(showHidden);
		}
		if (schedule.loading) { loadingState(c.body, "Reading the schedule…"); return; }
		if (schedule.error) { errorState(c.body, schedule.error, schedule.refresh, { variant: "inline" }); return; }
		const shown = (d) => d.events.filter((ev) => showHidden || !isHidden(ev, hidden));
		const columns = [
			{ key: "time", title: "Time", fit: true, cell: (ev) => timeText(ev) },
			{ key: "title", title: "Meeting", cell: (ev, td) => {
				const note = notes.get(ev.id);
				if (!note) return ev.title;
				actionButton(td, { text: ev.title, variant: "link", onClick: () => api.workspace.openNote(note.path) });
			} },
			{ key: "owner", title: "Owner", fit: true, cell: (ev) => ev.owner },
		];
		const actions = (ev, cell) => {
			actionButton(cell, { text: "Prep", busyText: "Prepping…", busy: requests.busy.has(`prep:${ev.id}`), onClick: () => prep(ev) });
			if (isHidden(ev, hidden)) actionButton(cell, { variant: "icon", icon: "eye", label: "Show again", onClick: () => setHidden(unhide(hidden, ev)) });
			else {
				actionButton(cell, { variant: "icon", icon: "eye-off", label: "Hide from Today", onClick: () => setHidden(hide(hidden, ev)) });
				if (ev.series) actionButton(cell, { variant: "icon", icon: "repeat", label: "Always hide this recurring meeting", onClick: () => setHidden(hide(hidden, ev, { series: true })) });
			}
		};
		const common = { columns, actions, rowMuted: (ev) => isHidden(ev, hidden), rowData: (ev) => ({ event: ev.id }), empty: "Nothing scheduled." };
		if (view === "day") table(c.body, { ...common, rows: shown(days[0]) });
		else if (!days.some((d) => shown(d).length)) emptyState(c.body, "Nothing scheduled this week.", { variant: "inline" });
		else table(c.body, { ...common, groups: days.filter((d) => shown(d).length).map((d) => ({ title: dayLabel(d.date), rows: shown(d) })) });
	};

	const drawNeeds = (el) => {
		const c = card(el, { title: "Needs you", icon: "bell" });
		const rows = [
			{ n: counts.drafts, text: (n) => `${n} follow-up${n === 1 ? "" : "s"} to send`, icon: "send", page: "followups" },
			{ n: counts.duplicates, text: (n) => `${n} meeting pair${n === 1 ? " looks" : "s look"} duplicated`, icon: "copy", page: "followups" },
			{ n: counts.parts, text: (n) => `${n} meeting${n === 1 ? " was" : "s were"} recorded in two parts`, icon: "split", page: "followups" },
			{ n: counts.inbox, text: (n) => `${n} email${n === 1 ? "" : "s"} to triage`, icon: "mail", page: "inbox" },
		].filter((r) => r.n > 0);
		if (!rows.length) { emptyState(c.body, "Nothing needs you right now.", { variant: "inline" }); return; }
		for (const r of rows) listRow(c.body, { title: r.text(r.n), icon: r.icon, chevron: true, onClick: () => go({ page: r.page }) });
	};

	const week = useMemo(() => {
		const start = ymd(startOfWeek(new Date()));
		const end = ymd(addDays(startOfWeek(new Date()), 6));
		const lastWeek = isoWeek(addDays(new Date(), -7));
		return {
			meetings: meetingsBetween(meetings.notes, s, start, end).length,
			customers: accountsMet(meetings.notes, s, { start, end }).length,
			review: reviews.notes.some((n) => n.basename === lastWeek),
			lastWeek,
		};
	}, [meetings.notes, reviews.notes, s]);

	const drawWeek = (el) => {
		const c = card(el, { title: "This week", icon: "calendar-range" });
		statTiles(c.body, [
			{ value: String(week.meetings), label: "meetings", onClick: () => go({ page: "today", view: "week" }) },
			{ value: String(week.customers), label: "customers", onClick: () => go({ page: "customers", range: "week" }) },
			{ value: week.review ? "Ready" : "Not yet", label: `review of ${week.lastWeek}`, onClick: () => go({ page: "review" }) },
		]);
	};

	return (
		<div class="home-page">
			<div class="home-row">
				<Kit class="home-main" draw={drawSchedule} deps={[days, notes, view, date, hidden, showHidden, hiddenCount, schedule.loading, schedule.error, requests.busy]} />
				<Kit class="home-side" draw={drawNeeds} deps={[counts.drafts, counts.duplicates, counts.parts, counts.inbox]} />
			</div>
			<Kit draw={drawWeek} deps={[week]} />
		</div>
	);
}
