// The schedule the Today page shows, read from two files a calendar sync writes:
//   - a schedule note (default System/Schedule.md): one "## Monday, Nov 30" section per day, each a table
//     "| Time | Meeting | Owner | Link |" with times like "1:30 PM – 2:00 PM" (or "All day"), "_Nothing scheduled._" when empty;
//   - a JSON file for today (default System/State/.schedule-today.json): { date, events: [{ id, series, summary, start,
//     end, organizer, account }] } with ISO start and end, and the calendar's event ids.
// The JSON wins for its day, because it carries the event ids a meeting note can be matched by.
import { MONTH_INDEX, ymd } from "./dates.js";

const pad = (n) => String(n).padStart(2, "0");

/** "1:30 PM" to "13:30", or "". */
export function to24h(text) {
	const m = /^(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?[Mm]\.?$/.exec(String(text ?? "").trim());
	if (!m) return /^\d{1,2}:\d{2}$/.test(String(text ?? "").trim()) ? String(text).trim().padStart(5, "0") : "";
	let h = Number(m[1]) % 12;
	if (/p/i.test(m[3])) h += 12;
	return `${pad(h)}:${m[2] ?? "00"}`;
}

/** A table row's cells, honouring `\|` inside a cell. */
export function splitRow(line) {
	const cells = [];
	let cur = "";
	const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
	for (let i = 0; i < body.length; i++) {
		if (body[i] === "\\" && body[i + 1] === "|") { cur += "|"; i++; continue; }
		if (body[i] === "|") { cells.push(cur.trim()); cur = ""; continue; }
		cur += body[i];
	}
	cells.push(cur.trim());
	return cells;
}

/** An owner worth showing: a shared calendar's generated id ("c_0d62...", "x.com_5r76...") is left out. */
export const ownerOf = (o) => {
	const name = String(o ?? "").trim().split("@")[0];
	return /^c_[0-9a-z]{16,}$/i.test(name) || /_[0-9a-z]{16,}$/i.test(name) || name.length > 40 ? "" : name;
};

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** The id a note-only event is hidden by: its day, start and title (the note carries no calendar id). */
export const noteEventId = (date, start, title) => `${date}-${start || "allday"}-${slug(title)}`;

/** The year a "Nov 30" heading is in, from the day the note was written (a December note can list January days). */
function yearFor(month, ref) {
	const y = ref.getFullYear();
	const diff = month - ref.getMonth();
	if (diff < -6) return y + 1;
	if (diff > 6) return y - 1;
	return y;
}

function frontmatter(text) {
	const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
	const out = {};
	if (!m) return out;
	for (const line of m[1].split(/\r?\n/)) {
		const kv = /^([\w-]+):\s*(.*)$/.exec(line);
		if (kv) out[kv[1]] = kv[2].replace(/^["']|["']$/g, "");
	}
	return out;
}

/**
 * Parses a schedule note into `{ synced, days: [{ date, events }] }`. `now` is the fallback for the year when the note
 * has no `Synced` date.
 */
export function parseScheduleNote(text, now = new Date()) {
	const fm = frontmatter(String(text ?? ""));
	const syncedAt = fm.Synced ? new Date(fm.Synced) : null;
	const ref = syncedAt && !Number.isNaN(syncedAt.getTime()) ? syncedAt : now;
	const days = [];
	let day = null;
	for (const line of String(text ?? "").split(/\r?\n/)) {
		const h = /^##\s+\w+,\s+([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{1,2})\b/.exec(line);
		if (h) {
			const month = MONTH_INDEX[h[1].toLowerCase()];
			if (month === undefined) { day = null; continue; }
			const date = ymd(new Date(yearFor(month, ref), month, Number(h[2])));
			day = { date, events: [] };
			days.push(day);
			continue;
		}
		if (/^#{1,2}\s/.test(line)) { day = null; continue; }
		if (!day || !line.trim().startsWith("|")) continue;
		const cells = splitRow(line);
		if (cells.length < 2 || /^:?-{2,}/.test(cells[0]) || /^time$/i.test(cells[0])) continue;
		const [time, title, owner = "", link = ""] = cells;
		if (!title) continue;
		const [a, b] = time.split(/\s*[–—-]\s*/);
		const start = to24h(a);
		const end = to24h(b);
		const url = /\]\((https?:[^)\s]+)\)/.exec(link)?.[1] ?? (/^https?:\/\/\S+$/.test(link) ? link : "");
		day.events.push({
			id: noteEventId(day.date, start, title), series: "", title, date: day.date, start, end,
			allDay: !start, owner: ownerOf(owner), link: url, account: "", source: "note",
		});
	}
	for (const d of days) d.events.sort(byStart);
	return { synced: syncedAt && !Number.isNaN(syncedAt.getTime()) ? syncedAt.toISOString() : "", days };
}

const byStart = (a, b) => (a.allDay === b.allDay ? (a.start || "").localeCompare(b.start || "") || a.title.localeCompare(b.title) : a.allDay ? -1 : 1);

function local(iso) {
	const s = String(iso ?? "");
	if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { date: s, time: "" };
	const d = new Date(s);
	if (Number.isNaN(d.getTime())) return { date: "", time: "" };
	return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

/** Parses the day's JSON into `{ date, events }` (local dates and "HH:MM" times), or null when it is not that shape. */
export function parseScheduleJson(text) {
	let data;
	try { data = JSON.parse(String(text ?? "")); } catch { return null; }
	if (!data || !Array.isArray(data.events)) return null;
	const events = data.events.map((e) => {
		const start = local(e.start?.dateTime ?? e.start?.date ?? e.start);
		const end = local(e.end?.dateTime ?? e.end?.date ?? e.end);
		const title = String(e.summary ?? e.title ?? "").trim() || "(no title)";
		return {
			id: String(e.id ?? noteEventId(start.date, start.time, title)), series: String(e.series ?? e.recurringEventId ?? ""),
			title, date: start.date || String(data.date ?? ""), start: start.time, end: end.time, allDay: !start.time,
			owner: ownerOf(e.organizer), link: String(e.link ?? e.hangoutLink ?? ""),
			account: String(e.account ?? ""), source: "json",
		};
	});
	const date = String(data.date ?? events[0]?.date ?? "");
	return { date, events: events.filter((e) => e.date === date).sort(byStart) };
}

/** The note's days with the JSON's day put in place of (or beside) the note's, in date order. */
export function mergeSchedule(noteDays = [], today = null) {
	const days = noteDays.filter((d) => !today || d.date !== today.date).map((d) => ({ ...d }));
	if (today?.date) days.push({ date: today.date, events: today.events });
	return days.sort((a, b) => a.date.localeCompare(b.date));
}

/** The days of the week (Monday to Sunday) that `date` is in, from a merged schedule; days with no section are empty. */
export function weekOf(days, monday) {
	const out = [];
	for (let i = 0; i < 7; i++) {
		const d = new Date(monday);
		d.setDate(d.getDate() + i);
		const date = ymd(d);
		out.push(days.find((x) => x.date === date) ?? { date, events: [] });
	}
	return out;
}

// ---- hidden events, kept in api.store as { events: [id], series: [id] } ----

export const EMPTY_HIDDEN = Object.freeze({ events: [], series: [] });

export const isHidden = (ev, hidden = EMPTY_HIDDEN) =>
	(hidden.events ?? []).includes(ev.id) || (!!ev.series && (hidden.series ?? []).includes(ev.series));

/** Hides one event, or every event of its series (`{ series: true }`). Returns a new object. */
export function hide(hidden = EMPTY_HIDDEN, ev, { series = false } = {}) {
	const out = { events: [...(hidden.events ?? [])], series: [...(hidden.series ?? [])] };
	if (series && ev.series) { if (!out.series.includes(ev.series)) out.series.push(ev.series); }
	else if (!out.events.includes(ev.id)) out.events.push(ev.id);
	return out;
}

/** Shows an event again: removes its own id and its series. Returns a new object. */
export function unhide(hidden = EMPTY_HIDDEN, ev) {
	return {
		events: (hidden.events ?? []).filter((id) => id !== ev.id),
		series: (hidden.series ?? []).filter((id) => !ev.series || id !== ev.series),
	};
}
