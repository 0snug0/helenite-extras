// Today: the schedule as a calendar's time grid (a day or its week, with the filters, all in the route so Back and
// Forward walk them), each meeting with its note, its account, Prep and hide; the "Needs you" card and this week's numbers.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { button, card, choose, emptyState, errorState, listRow, loadingState, menu, notice, prompt, renderIcon, segmented, statTiles, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { addDays, clockLabel, isoWeek, parseYmd, startOfWeek, ymd } from "../lib/dates.js";
import { OVERRIDE_PREFIX, accountFor, hide, isHidden, overridesOf, unhide } from "../lib/schedule.js";
import { accountNames, accountNote, accountsMet, matchMeeting, meetingsBetween, prepNoteFor } from "../lib/meetings.js";
import { filterEvents, filterParams, filtersOf, firstName, isPast, rangeTitle, responseOf, visibleDays } from "../lib/timegrid.js";
import { personLine, timeGrid } from "../components/TimeGrid.js";

const RESPONSE_TEXT = { tentative: "tentative", needsAction: "no response", declined: "declined" };
const shortTime = (hhmm) => clockLabel(hhmm).replace(/ [AP]M$/, "");
const el = (parent, tag, cls, text) => {
	const e = parent.ownerDocument.createElement(tag);
	if (cls) e.className = cls;
	if (text !== undefined) e.textContent = text;
	parent.appendChild(e);
	return e;
};
/** A link in a card: opens with a click or Enter, never navigates the frame. */
const link = (parent, text, onOpen, cls = "") => {
	const a = el(parent, "a", `home-link ${cls}`.trim(), text);
	a.setAttribute("role", "link");
	a.tabIndex = 0;
	a.addEventListener("click", (e) => { e.preventDefault(); onOpen(e); });
	a.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(e); } });
	return a;
};

/** The user's account overrides from api.store, and a setter that writes one through. */
function useOverrides(api) {
	const [overrides, setOverrides] = useState({});
	useEffect(() => {
		let on = true;
		Promise.resolve(api.store.all?.()).then((all) => { if (on) setOverrides(overridesOf(all)); }, () => {});
		return () => { on = false; };
	}, [api]);
	const set = (id, account) => {
		setOverrides((o) => ({ ...o, [id]: account }));
		Promise.resolve(api.store.set(`${OVERRIDE_PREFIX}${id}`, account)).catch(() => notice("Could not save the account"));
	};
	return [overrides, set];
}

export default function Today() {
	const { api, s, route, go, data, hidden, setHidden, requests, counts, refresh } = useApp();
	const todayDate = ymd(new Date());
	const view = route.view === "week" ? "week" : "day";
	const date = parseYmd(route.date) ? route.date : todayDate;
	const filters = filtersOf(route);
	const { schedule, meetings, reviews, accounts } = data;
	const [overrides, setOverride] = useOverrides(api);
	const memory = useRef({}); // the grid's scroll position and focus, across redraws

	// Without responses (only the schedule note or today's JSON), every meeting counts as accepted.
	const shownFilters = schedule.responses ? filters : { ...filters, declined: true, noresp: true };
	const all = useMemo(() => schedule.days.flatMap((d) => d.events), [schedule.days]);
	const days = useMemo(() => visibleDays(view, date, all), [view, date, all]);
	const inRange = useMemo(() => all.filter((ev) => days.includes(ev.date) || (ev.allDay && ev.date < days[0] && (ev.endDate ?? "") > days[0])), [all, days]);
	const events = useMemo(() => filterEvents(inRange, shownFilters, (ev) => isHidden(ev, hidden)), [inRange, shownFilters.declined, shownFilters.noresp, shownFilters.hidden, hidden]); // eslint-disable-line react-hooks/exhaustive-deps

	// The meeting note and the prep note of each shown event, matched once per data change.
	const notes = useMemo(() => {
		const out = new Map();
		for (const ev of inRange) out.set(ev.id, { note: matchMeeting(ev, meetings.notes, s), prep: prepNoteFor(ev, accounts.notes, s) });
		return out;
	}, [inRange, meetings.notes, accounts.notes, s]);
	const names = useMemo(() => accountNames(accounts.notes), [accounts.notes]);

	const nav = (next = {}, f = filters) => go({ page: "today", view, date, ...filterParams(f), ...next });
	const move = (n) => nav({ date: ymd(addDays(parseYmd(date), n * (view === "week" ? 7 : 1))) });

	// The matched meeting note supplies what the schedule may lack: the event id; the account is the one shown.
	const prep = (ev, account) => {
		const n = notes.get(ev.id)?.note;
		const eventId = (ev.source !== "note" ? ev.id : "") || String(n?.fm?.[s.eventIdField] ?? "").trim();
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

	/** Asks for the meeting's account: a list of the vault's accounts when it is short, else a name to type. */
	const pickAccount = async (ev, seed = "") => {
		const title = `Assign "${ev.title}" to an account`;
		const lower = ev.title.toLowerCase();
		const suggested = names.filter((n) => lower.includes(n.toLowerCase()));
		let chosen;
		if (names.length && names.length <= 40) chosen = await choose({ title, options: [...suggested, ...names.filter((n) => !suggested.includes(n))].map((n) => ({ value: n, text: n })) });
		else {
			const typed = await prompt({ title, label: "Account", value: seed || suggested[0] || "", action: "Assign" });
			chosen = typed && (names.find((n) => n.toLowerCase() === typed.trim().toLowerCase()) ?? typed.trim());
		}
		if (chosen) setOverride(ev.id, chosen);
	};

	const tooltipOf = (ev) => {
		const r = responseOf(ev);
		const when = ev.allDay ? "All day" : `${clockLabel(ev.start)} – ${clockLabel(ev.end)}`;
		return [ev.title, when, RESPONSE_TEXT[r] ? `(${RESPONSE_TEXT[r]})` : ""].filter(Boolean).join("\n");
	};
	const classOf = (ev) => {
		const r = responseOf(ev);
		return [r !== "accepted" && `is-${r === "needsAction" ? "noresp" : r}`, isHidden(ev, hidden) && "is-hidden", isPast(ev, new Date()) && "is-past"].filter(Boolean).join(" ");
	};

	const drawEvent = (c, { ev }) => {
		const { note, prep: prepNote } = notes.get(ev.id) ?? {};
		// 12:00 Title (the start without AM or PM, on one line); the title opens the meeting note, else the calendar event.
		const t = el(c, "div", "home-ev-title");
		el(t, "span", "home-ev-time", shortTime(ev.start));
		if (note) link(t, ev.title, () => api.workspace.openNote(note.path));
		else if (ev.htmlLink && api.workspace.openUrl) link(t, ev.title, () => api.workspace.openUrl(ev.htmlLink));
		else el(t, "span", "", ev.title);

		// The account: x removes it from this meeting, + picks one; a guess from an email domain is asked about.
		const { account, source } = accountFor(ev, note, overrides, s);
		const acct = el(c, "div", "home-ev-line");
		if (account) {
			const x = button(acct, { variant: "icon", icon: "x", label: `Remove ${account} from this meeting`, onClick: () => setOverride(ev.id, "") });
			x.el.classList.add("home-ev-mini");
			const target = accountNote(accounts.notes, account);
			if (source === "guess" && !target) link(acct, `${account}?`, () => pickAccount(ev, account), "is-guess").title = "Guessed from an email domain: pick the real account";
			else if (target) link(acct, account, () => api.workspace.openNote(target.path));
			else el(acct, "span", "", account);
		} else {
			const plus = button(acct, { variant: "icon", icon: "plus", label: "Assign this meeting to an account", onClick: () => pickAccount(ev) });
			plus.el.classList.add("home-ev-mini");
		}

		// Prep, or the prep note once there is one (so a second click cannot write over a brief).
		const p = el(c, "div", "home-ev-line");
		if (prepNote) {
			const a = link(p, "", () => api.workspace.openNote(prepNote.path));
			renderIcon(el(a, "span", "home-ev-icon"), "file-text");
			a.append("Prep note");
		} else actionButton(p, { text: "Prep", icon: "brain", busyText: "Prepping…", busy: requests.busy.has(`prep:${ev.id}`), onClick: () => prep(ev, account) });

		const who = firstName(ev.owner);
		if (who) personLine(c, who);

		// Hide from this view only (nothing goes to the calendar): a recurring meeting asks whether to hide the series; a
		// one-off asks for a second click within 3 seconds.
		if (isHidden(ev, hidden)) {
			button(c, { variant: "icon", icon: "undo-2", label: "Show again", onClick: () => setHidden(unhide(hidden, ev)) }).el.classList.add("home-ev-x");
			return;
		}
		let armed = null;
		const x = button(c, { variant: "icon", icon: "x", label: "Hide from this calendar view", onClick: (e) => {
			e.stopPropagation();
			if (ev.series) {
				menu([
					{ title: "Hide this meeting", icon: "eye-off", onClick: () => setHidden(hide(hidden, ev)) },
					{ title: "Always hide this recurring meeting", icon: "repeat", onClick: () => setHidden(hide(hidden, ev, { series: true })) },
				], { x: e.clientX, y: e.clientY }).catch(() => {});
				return;
			}
			if (!armed) {
				x.el.classList.add("is-armed");
				x.el.setAttribute("aria-label", "Click again to hide");
				armed = setTimeout(() => { armed = null; x.el.classList.remove("is-armed"); x.el.setAttribute("aria-label", "Hide from this calendar view"); }, 3000);
				return;
			}
			clearTimeout(armed);
			setHidden(hide(hidden, ev));
		} });
		x.el.classList.add("home-ev-x");
	};

	const drawSchedule = (host) => {
		const c = card(host, { title: "Schedule", icon: "calendar" });
		const bar = toolbar(c.body, { label: "Schedule" });
		bar.classList.add("home-tg-bar");
		actionButton(bar, { text: "Today", onClick: () => nav({ date: todayDate }) });
		actionButton(bar, { variant: "icon", icon: "chevron-left", label: view === "week" ? "Previous week" : "Previous day", onClick: () => move(-1) });
		actionButton(bar, { variant: "icon", icon: "chevron-right", label: view === "week" ? "Next week" : "Next day", onClick: () => move(1) });
		el(bar, "span", "home-tg-title", rangeTitle(view, date));
		segmented(bar, { options: [{ value: "day", text: "Day" }, { value: "week", text: "Week" }], value: view, onChange: (v) => nav({ view: v }) });
		const toggle = (text, label, key) => {
			const b = actionButton(bar, { text, label, onClick: () => nav({}, { ...filters, [key]: !filters[key] }) });
			b.setPressed(filters[key]);
		};
		if (schedule.responses) {
			toggle("Declined", "Show meetings I declined", "declined");
			toggle("No response", "Show meetings I have not accepted or declined", "noresp");
		}
		toggle("Hidden", "Show meetings I hid from this view", "hidden");
		if (schedule.loading) { loadingState(c.body, "Reading the schedule…"); return; }
		if (schedule.error) { errorState(c.body, schedule.error, schedule.refresh, { variant: "inline" }); return; }
		return timeGrid(c.body, {
			days, events, drawEvent, classOf, tooltipOf, memory: memory.current,
			empty: "No meetings in this range (check the filters above).",
		});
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
				<Kit class="home-main" draw={drawSchedule} deps={[days, events, notes, names, overrides, view, date, filters.declined, filters.noresp, filters.hidden, hidden, schedule.loading, schedule.error, schedule.responses, requests.busy]} />
				<Kit class="home-side" draw={drawNeeds} deps={[counts.drafts, counts.duplicates, counts.parts, counts.inbox]} />
			</div>
			<Kit draw={drawWeek} deps={[week]} />
		</div>
	);
}
