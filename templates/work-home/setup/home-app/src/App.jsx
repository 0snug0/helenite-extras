// Work Home: a work vault's home page. Five pages in one app, chosen by the route's `page`, so the tab's Back and
// Forward buttons and deep links (```helenite-app home page=inbox```) walk them. Every folder and field is a setting.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useApi, useNotes, useRoute } from "./helenite/index.jsx";
import { callout, sectionHeading, setBridge, tabs } from "./ui-kit.js";
import { AppCtx, Kit, actionButton, useRequests, useStored } from "./ui.jsx";
import { notesIn, readSettings } from "./lib/settings.js";
import { addDays, isoWeek, ymd } from "./lib/dates.js";
import { combineSchedule } from "./lib/schedule.js";
import { draftsOf, inboxOf } from "./lib/lists.js";
import { splitParts } from "./lib/meetings.js";
import { installTooltips } from "./ui-kit.js";
import Today from "./pages/Today.jsx";
import FollowUps from "./pages/FollowUps.jsx";
import Inbox from "./pages/Inbox.jsx";
import Customers from "./pages/Customers.jsx";
import Review from "./pages/Review.jsx";

const PAGES = [
	{ id: "today", text: "Today", Page: Today },
	{ id: "followups", text: "Follow-ups", Page: FollowUps },
	{ id: "inbox", text: "Inbox", Page: Inbox },
	{ id: "customers", text: "Customers", Page: Customers },
	{ id: "review", text: "Review", Page: Review },
];

/**
 * The schedule, from the week's JSON, today's JSON and the schedule note (each optional), read together:
 * `{ days, synced, responses, loading, error, refresh }`.
 */
function useSchedule(api, s) {
	const [state, setState] = useState({ days: [], synced: "", responses: false, loading: true, error: null });
	const [tick, setTick] = useState(0);
	useEffect(() => {
		let on = true;
		const read = (path) => api.vault.read(path).then((t) => t, () => null);
		Promise.all([read(s.scheduleEventsFile), read(s.scheduleJson), read(s.scheduleNote)]).then(([week, today, note]) => {
			if (!on) return;
			if (week === null && today === null && note === null) { setState({ days: [], synced: "", responses: false, loading: false, error: `No schedule yet: ${s.scheduleNote} was not found.` }); return; }
			setState({ ...combineSchedule({ week, today, note }), loading: false, error: null });
		});
		return () => { on = false; };
	}, [api, s.scheduleEventsFile, s.scheduleNote, s.scheduleJson, tick]);
	return { ...state, refresh: () => setTick((t) => t + 1) };
}

export default function App() {
	const api = useApi();
	const s = useMemo(() => { setBridge(api); return readSettings(api.settings); }, [api]);
	const [route, go] = useRoute({ page: "today" });
	const page = PAGES.find((p) => p.id === route.page) ?? PAGES[0];

	const meetings = useNotes({ from: notesIn(s.meetingsFolder) });
	const emails = useNotes({ from: notesIn(s.emailFolder) });
	const chats = useNotes({ from: notesIn(s.chatFolder) });
	const accounts = useNotes({ from: notesIn(s.accountsFolder) });
	const reviews = useNotes({ from: `${s.reviewsFolder.replace(/\/+$/, "")}/*.md` });
	const schedule = useSchedule(api, s);
	const [duplicates, setDuplicates] = useStored(api, "duplicates", { at: "", items: [] });
	const [hidden, setHidden] = useStored(api, "hidden", { events: [], series: [] });
	const requests = useRequests(api, s.requestsFolder, s.bridgeHelp);

	const refresh = () => { meetings.refresh(); emails.refresh(); chats.refresh(); accounts.refresh(); reviews.refresh(); schedule.refresh(); };

	// The design system's tooltips (ui.tooltip), half a second after the pointer rests on something. Helenite installs them
	// in every app frame already; this covers the app run anywhere else (a second install does nothing).
	const root = useRef(null);
	useEffect(() => installTooltips(root.current), []);

	// Keeps the lists current without a button: every 30 s, and when the window comes back into view.
	useEffect(() => {
		const tick = () => { if (document.visibilityState === "visible") refresh(); };
		const id = setInterval(tick, 30000);
		document.addEventListener("visibilitychange", tick);
		return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
	});

	// What the "Needs you" card and the nav badges count.
	const counts = useMemo(() => {
		const drafts = draftsOf(emails.notes.filter((n) => n.path.startsWith(`${s.draftsEmailFolder}/`)), chats.notes, s).length;
		const since = ymd(addDays(new Date(), -s.partsDays));
		const parts = splitParts(meetings.notes, s, since).length;
		return { drafts, parts, duplicates: duplicates.items?.length ?? 0, inbox: inboxOf(emails.notes, s, "open").length };
	}, [emails.notes, chats.notes, meetings.notes, duplicates, s]);

	const ctx = { api, s, route, go, data: { meetings, emails, chats, accounts, reviews, schedule }, duplicates, setDuplicates, hidden, setHidden, requests, counts, refresh };
	const { Page } = page;
	const thisWeek = isoWeek(new Date());

	return (
		<AppCtx.Provider value={ctx}>
			<div class="app home" ref={root}>
				<Kit class="home-head" deps={[thisWeek]} draw={(el) => {
					sectionHeading(el, { title: "Home", extra: thisWeek, level: 1 });
				}} />
				<Kit class="home-nav" deps={[page.id, counts.drafts + counts.duplicates + counts.parts, counts.inbox]} draw={(el) => {
					tabs(el, {
						tabs: PAGES.map((p) => ({ id: p.id, text: p.text, badge: p.id === "followups" ? counts.drafts + counts.duplicates + counts.parts : p.id === "inbox" ? counts.inbox : 0 })),
						value: page.id,
						onSelect: (id) => go({ page: id }),
					});
				}} />
				{requests.bridgeDown && (
					<Kit class="home-bridge" deps={[s.bridgeHelp]} draw={(el) => {
						callout(el, { tone: "warning", text: `Work Bridge isn't running, so Prep, Triage and the other actions cannot run. ${s.bridgeHelp}`, action: { text: "Hide", onClick: requests.dismissBridge } });
					}} />
				)}
				<Page />
			</div>
		</AppCtx.Provider>
	);
}
