// Today: the schedule as a calendar's time grid (a day, a few days from it, or the week, with the filters, all in the
// route so Back and Forward walk them), each meeting with its type, its note, its account, Prep and hide; the "Needs you"
// card and this week's numbers.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { card, emptyState, errorState, listRow, loadingState, menu, notice, renderIcon, segmented, statTiles, toolbar } from "../ui-kit.js";
import { Kit, actionButton, useApp } from "../ui.jsx";
import { addDays, clockLabel, isoWeek, parseYmd, startOfWeek, ymd } from "../lib/dates.js";
import { OVERRIDE_PREFIX, accountFor, hide, isHidden, overridesOf, unhide } from "../lib/schedule.js";
import { accountNames, accountNote, accountsMet, matchMeeting, meetingsBetween, prepNoteFor } from "../lib/meetings.js";
import { filterEvents, filtersOf, firstName, isPast, multiCountOf, openDate, rangeTitle, responseOf, scheduleParams, stepOf, stripOf, viewLabel, viewOf, viewSize } from "../lib/timegrid.js";
import { TYPES, accountInTitle, classifyInvite, contextOf, customerGuess, hasPrep, prepArgs, prepReadyText, selfOf } from "../lib/meetingtype.js";
import { personLine, timeGrid } from "../components/TimeGrid.js";
import { openAccountPicker } from "../components/AccountPicker.js";
import { isPrepped, meetingNotePath, meetingNoteText } from "../lib/meetingnote.js";
import { sendRequest } from "../lib/requests.js";

const RESPONSE_TEXT = { tentative: "tentative", needsAction: "no response", declined: "declined" };
const shortTime = (hhmm) => clockLabel(hhmm).replace(/ [AP]M$/, "");
const el = (parent, tag, cls, text) => {
	const e = parent.ownerDocument.createElement(tag);
	if (cls) e.className = cls;
	if (text !== undefined) e.textContent = text;
	parent.appendChild(e);
	return e;
};
/** A compact button in a card (the kit's buttons are too tall for a 16px line): an icon and a text, or an icon only. */
const chip = (parent, { icon, text, label, cls = "home-chip", onClick }) => {
	const b = el(parent, "button", cls);
	b.type = "button";
	if (label) b.setAttribute("aria-label", label);
	if (icon) renderIcon(el(b, "span", "home-ev-icon"), icon);
	if (text) b.append(text);
	b.addEventListener("click", (e) => { e.stopPropagation(); onClick(e); });
	return b;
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
	const view = viewOf(route);
	const date = parseYmd(route.date) ? route.date : openDate(view, todayDate);
	const multiCount = multiCountOf(s);
	const filters = filtersOf(route);
	const { schedule, meetings, reviews, accounts } = data;
	const [overrides, setOverride] = useOverrides(api);
	const memory = useRef({}); // the grid's scroll position and strip, across redraws

	// Without responses (only the schedule note or today's JSON), every meeting counts as accepted.
	const shownFilters = schedule.responses ? filters : { ...filters, declined: true, noresp: true };
	const all = useMemo(() => schedule.days.flatMap((d) => d.events), [schedule.days]);
	// The strip of days on screen; one already drawn is kept while the date is in it, so a scroll does not rebuild it.
	const strip = useMemo(() => {
		const out = stripOf(view, date, memory.current.strip);
		memory.current.strip = { view, days: out.days };
		return out;
	}, [view, date]);
	const days = strip.days;
	const self = useMemo(() => selfOf(all), [all]);
	const inRange = useMemo(() => all.filter((ev) => days.includes(ev.date) || (ev.allDay && ev.date < days[0] && (ev.endDate ?? "") > days[0])), [all, days]);
	const events = useMemo(() => filterEvents(inRange, shownFilters, (ev) => isHidden(ev, hidden)), [inRange, shownFilters.declined, shownFilters.noresp, shownFilters.hidden, hidden]); // eslint-disable-line react-hooks/exhaustive-deps

	// The meeting note and the prep note of each shown event, matched once per data change.
	const notes = useMemo(() => {
		const out = new Map();
		for (const ev of inRange) out.set(ev.id, { note: matchMeeting(ev, meetings.notes, s), prep: prepNoteFor(ev, accounts.notes, s) });
		return out;
	}, [inRange, meetings.notes, accounts.notes, s]);
	const names = useMemo(() => accountNames(accounts.notes), [accounts.notes]);

	const nav = (next = {}, f = filters, opts) => go(scheduleParams({ view, date, filters: f, ...next }), opts);
	const move = (n) => nav({ date: ymd(addDays(parseYmd(openDate(view, date)), n * stepOf(view))) });

	/** The meeting's note: the one matched, else a new one made from the event (so a click and Prep share one note). */
	const ensureNote = async (ev, account = "") => {
		const found = notes.get(ev.id)?.note;
		if (found) return found.path;
		const path = meetingNotePath(ev, s);
		try {
			if (await api.vault.read(path).then(() => true, () => false)) return path; // there already: never write over it
			await api.vault.write(path, meetingNoteText(ev, s, { account }));
			refresh();
			return path;
		} catch (e) {
			notice(`Could not create the meeting note: ${e?.message ?? e}`, { kind: "error" });
			return null;
		}
	};
	const openNote = async (ev, account = "") => {
		const path = await ensureNote(ev, account);
		if (path) api.workspace.openNote(path);
	};

	// The meeting note supplies what the schedule may lack: the event id; the account and type are the ones shown (the type
	// picks the bridge's prompt for that kind of meeting). The brief is written into the note's Prep section.
	const prep = async (ev, account, type) => {
		const meeting = await ensureNote(ev, account);
		if (!meeting) return;
		const n = notes.get(ev.id)?.note;
		const eventId = (ev.source !== "note" ? ev.id : "") || String(n?.fm?.[s.eventIdField] ?? "").trim();
		return requests.run(`prep:${ev.id}`, "prep", prepArgs(ev, { eventId, account, meeting, type }), {
			label: TYPES[type] && type !== "unknown" ? `${TYPES[type].label} prep` : "Prep",
			done: (out) => {
				const path = typeof out === "string" ? out : out?.path;
				notice(prepReadyText(type, path, ev.title), { kind: "success" });
				if (path) api.workspace.openNote(path);
				refresh();
			},
		});
	};

	/** Asks for the meeting's account with a picker under `anchor`: the vault's accounts, then Salesforce's, as you type. */
	const pickAccount = (ev, seed, anchor) => {
		const lower = ev.title.toLowerCase();
		const suggested = names.filter((n) => lower.includes(n.toLowerCase()));
		openAccountPicker(anchor, {
			title: `Assign "${ev.title}" to an account`,
			names: [...suggested, ...names.filter((n) => !suggested.includes(n))],
			seed: seed || suggested[0] || "",
			search: (query) => sendRequest(api, "search-accounts", { query }, { folder: s.requestsFolder }).then((out) => (Array.isArray(out) ? out : [])),
			onPick: (name) => setOverride(ev.id, name),
		});
	};

	/** A meeting's account (shown, prepped with), its type and its second line: `{ account, source, type, context }`. */
	const infoOf = (ev) => {
		const note = notes.get(ev.id)?.note;
		let { account, source } = accountFor(ev, note, overrides, s);
		if (!account && source !== "removed") {
			account = accountInTitle(ev.title, names);
			if (account) source = "title";
		}
		const o = { internalDomains: s.internalDomains, partnerDomains: s.partnerDomains, self, accountNames: names };
		const type = classifyInvite({ ...ev, account }, o);
		// A customer meeting without an account guesses one from the customer's domain, shown with a "?".
		const guess = type === "customer" && !account && source !== "removed" ? customerGuess(ev, o) : "";
		return { account, source, type, guess, context: contextOf(type, ev, { account: account || guess, self }) };
	};
	const tooltipOf = (ev) => {
		const r = responseOf(ev);
		const when = ev.allDay ? "All day" : `${clockLabel(ev.start)} – ${clockLabel(ev.end)}`;
		const { context, source, guess } = infoOf(ev);
		const who = firstName(ev.owner);
		return [ev.title, when, `${context.text}${source === "guess" || guess ? "?" : ""}`, who && `Organizer: ${who}`, RESPONSE_TEXT[r] ? `(${RESPONSE_TEXT[r]})` : ""].filter(Boolean).join("\n");
	};
	const classOf = (ev) => {
		const r = responseOf(ev);
		return [r !== "accepted" && `is-${r === "needsAction" ? "noresp" : r}`, isHidden(ev, hidden) && "is-hidden", isPast(ev, new Date()) && "is-past"].filter(Boolean).join(" ");
	};

	const drawEvent = (c, { ev }) => {
		const { note, prep: legacyPrep } = notes.get(ev.id) ?? {};
		const { account, source, type, guess, context } = infoOf(ev);
		c.dataset.type = type;
		// 1. 12:00 Title (the start without AM or PM); the title opens the meeting note, making it when there is none. The
		// calendar event is one click away, beside it.
		const t = el(c, "div", "home-ev-title");
		el(t, "span", "home-ev-time", shortTime(ev.start));
		link(t, ev.title, () => openNote(ev, account));
		if (ev.htmlLink && api.workspace.openUrl) chip(t, { icon: "calendar", label: "Open in Google Calendar", cls: "home-mini", onClick: () => api.workspace.openUrl(ev.htmlLink) });

		// 2. The type's icon and what the meeting is about: the account opens its note; a guess from an email domain is
		// asked about. x removes the account from this meeting, + picks one (both on hover, on focus and when open).
		const line = el(c, "div", "home-ev-line");
		renderIcon(el(line, "span", "home-ev-icon"), context.icon);
		const isCustomer = type === "customer" || type === "customer-internal";
		const target = account && accountNote(accounts.notes, account);
		if (guess) link(line, `${guess}?`, (e) => pickAccount(ev, guess, e.currentTarget), "is-guess").title = "Guessed from an email domain: pick the real account";
		else if (isCustomer && account && source === "guess" && !target) link(line, `${account}?`, (e) => pickAccount(ev, account, e.currentTarget), "is-guess").title = "Guessed from an email domain: pick the real account";
		else if (isCustomer && target) link(line, context.text, () => api.workspace.openNote(target.path));
		else el(line, "span", "", context.text);
		if (account) chip(line, { icon: "x", label: `Remove ${account} from this meeting`, cls: "home-mini", onClick: () => setOverride(ev.id, "") });
		else chip(line, { icon: "plus", label: "Assign this meeting to an account", cls: "home-mini", onClick: (e) => pickAccount(ev, "", e.currentTarget) });

		// 3. Prep, or the prep note once there is one (so a second click cannot write over a brief), and the organizer. A
		// focus block or a company meeting has nothing to prep.
		const p = el(c, "div", "home-ev-line");
		if (isPrepped(note) || legacyPrep) {
			const a = link(p, "", () => api.workspace.openNote(isPrepped(note) ? note.path : legacyPrep.path));
			renderIcon(el(a, "span", "home-ev-icon"), "file-text");
			a.append("Prep");
		} else if (hasPrep(type)) {
			const busy = requests.busy.has(`prep:${ev.id}`);
			const kind = TYPES[type] && type !== "unknown" ? ` (${TYPES[type].label})` : "";
			const b = chip(p, { icon: "sparkles", text: busy ? "Prepping…" : "Prep", label: `Prep for ${ev.title}${kind}`, onClick: () => prep(ev, account, type) });
			if (kind) b.title = `${TYPES[type].label} prep`;
			if (busy) { b.disabled = true; b.setAttribute("aria-busy", "true"); }
		}
		const who = firstName(ev.owner);
		if (who) personLine(p, who);

		// Hide from this view only (nothing goes to the calendar): a recurring meeting asks whether to hide the series; a
		// one-off asks for a second click within 3 seconds.
		if (isHidden(ev, hidden)) {
			chip(c, { icon: "undo-2", label: "Show again", cls: "home-mini home-ev-x", onClick: () => setHidden(unhide(hidden, ev)) });
			return;
		}
		let armed = null;
		const x = chip(c, { icon: "x", label: "Hide from this calendar view", cls: "home-mini home-ev-x", onClick: (e) => {
			if (ev.series) {
				menu([
					{ title: "Hide this meeting", icon: "eye-off", onClick: () => setHidden(hide(hidden, ev)) },
					{ title: "Always hide this recurring meeting", icon: "repeat", onClick: () => setHidden(hide(hidden, ev, { series: true })) },
				], { x: e.clientX, y: e.clientY }).catch(() => {});
				return;
			}
			if (!armed) {
				x.classList.add("is-armed");
				x.setAttribute("aria-label", "Click again to hide");
				armed = setTimeout(() => { armed = null; x.classList.remove("is-armed"); x.setAttribute("aria-label", "Hide from this calendar view"); }, 3000);
				return;
			}
			clearTimeout(armed);
			setHidden(hide(hidden, ev));
		} });
	};

	const drawSchedule = (host) => {
		const c = card(host, { title: "Schedule", icon: "calendar" });
		const bar = toolbar(c.body, { label: "Schedule" });
		bar.classList.add("home-tg-bar");
		const unit = view === "week" ? "week" : "day";
		actionButton(bar, { text: "Today", onClick: () => nav({ date: openDate(view, todayDate) }) });
		actionButton(bar, { variant: "icon", icon: "chevron-left", label: `Previous ${unit}`, onClick: () => move(-1) });
		actionButton(bar, { variant: "icon", icon: "chevron-right", label: `Next ${unit}`, onClick: () => move(1) });
		const title = el(bar, "span", "home-tg-title", rangeTitle(days.slice(strip.index, strip.index + viewSize(view, multiCount).count)));
		segmented(bar, {
			options: ["day", "multi", "week"].map((v) => ({ value: v, text: viewLabel(v, multiCount) })),
			value: view,
			onChange: (v) => nav({ view: v, date: openDate(v, date) }),
		});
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
			days, index: strip.index, ...viewSize(view, multiCount), events, drawEvent, classOf, tooltipOf, memory: memory.current,
			hourPx: s.hourHeight,
			empty: "No meetings in this range (check the filters above).",
			// The title follows the scroll; the first day on screen becomes the route's date without a history entry.
			onRange: (shown) => { title.textContent = rangeTitle(shown); },
			onSettle: (first) => { if (first && first !== date) nav({ date: first }, filters, { replace: true }); },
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
			{ value: String(week.meetings), label: "meetings", onClick: () => go(scheduleParams({ view: "week", date: openDate("week", todayDate) })) },
			{ value: String(week.customers), label: "customers", onClick: () => go({ page: "customers", range: "week" }) },
			{ value: week.review ? "Ready" : "Not yet", label: `review of ${week.lastWeek}`, onClick: () => go({ page: "review" }) },
		]);
	};

	return (
		<div class="home-page">
			<div class="home-row">
				<Kit class="home-main" draw={drawSchedule} deps={[strip, events, notes, names, overrides, self, view, date, multiCount, s.hourHeight, filters.declined, filters.noresp, filters.hidden, hidden, schedule.loading, schedule.error, schedule.responses, requests.busy]} />
				<Kit class="home-side" draw={drawNeeds} deps={[counts.drafts, counts.duplicates, counts.parts, counts.inbox]} />
			</div>
			<Kit draw={drawWeek} deps={[week]} />
		</div>
	);
}
