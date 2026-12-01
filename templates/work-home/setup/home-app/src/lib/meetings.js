// Meeting notes: finding the note for a calendar event, grouping customer meetings by account, and the "recorded in two
// parts" notes. Every field name comes from the settings (settings.js), so nothing here knows a vault's own names.
import { dayOf } from "./dates.js";

const first = (v) => (Array.isArray(v) ? v[0] : v);
const text = (v) => String(first(v) ?? "").trim();

/** Lower case, punctuation and the separators sync tools disagree on (`_`, `-`, `<>`, `|`, `+`) as single spaces. */
export function normalizeTitle(s) {
	return String(s ?? "")
		.toLowerCase()
		.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
		.replace(/^\d{8}\s*-\s*/, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

/** Dice similarity of two titles' letter pairs, 0 to 1, after `normalizeTitle`. */
export function similarity(a, b) {
	const x = normalizeTitle(a).replace(/ /g, "");
	const y = normalizeTitle(b).replace(/ /g, "");
	if (!x || !y) return 0;
	if (x === y) return 1;
	if (x.length < 2 || y.length < 2) return 0;
	const pairs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; };
	const px = pairs(x);
	const py = pairs(y);
	let both = 0;
	for (const [p, n] of px) both += Math.min(n, py.get(p) ?? 0);
	return (2 * both) / (x.length - 1 + y.length - 1);
}

/** A meeting note's title: its title field (an alias) or the file name without a leading "YYYYMMDD-". */
export function meetingTitle(note, s) {
	return text(note.fm?.[s.titleField]) || String(note.basename ?? "").replace(/^\d{8}\s*-\s*/, "");
}

/** The calendar id without a recurring instance's suffix ("abc_20261130T193000Z" -> "abc"). */
const baseId = (id) => String(id ?? "").replace(/_(?:R?\d{8}(?:T\d{6}Z?)?|rec\d{8})$/, "");

/**
 * The meeting note for an event: the note whose event-id field is the event's id (or the id of its series), else a note
 * of the same day whose title is at least `threshold` similar. `notes` are `{ path, basename, fm }`.
 */
export function matchMeeting(ev, notes, s, threshold = 0.8) {
	const ids = new Set([ev.id, baseId(ev.id)].filter(Boolean));
	const sameDay = [];
	for (const n of notes) {
		const id = text(n.fm?.[s.eventIdField]);
		if (id && (ids.has(id) || ids.has(baseId(id)))) return n;
		if (dayOf(n.fm?.[s.meetingDateField]) === ev.date || String(n.basename ?? "").startsWith(ev.date.replace(/-/g, ""))) sameDay.push(n);
	}
	let best = null;
	let score = threshold;
	for (const n of sameDay) {
		const sc = similarity(ev.title, meetingTitle(n, s));
		if (sc >= score) { best = n; score = sc; }
	}
	return best;
}

/** Is a note a meeting (its type field is the meeting type)? Case and quotes do not matter. */
export const isMeeting = (note, s) => text(note.fm?.[s.typeField]).toLowerCase() === String(s.meetingType).toLowerCase();

/**
 * Customer meetings between `start` and `end` ("YYYY-MM-DD", both included), one row per account, newest first:
 * `[{ account, meetings: [{ path, date, title }], extra: { label: value } }]`. `columns` are `[{ field, label }]` read
 * from the newest meeting that has them.
 */
export function accountsMet(notes, s, { start, end, columns = [] }) {
	const groups = new Map();
	for (const n of notes) {
		if (!isMeeting(n, s)) continue;
		const account = text(n.fm?.[s.accountField]);
		const date = dayOf(n.fm?.[s.meetingDateField]);
		if (!account || !date || date < start || date > end) continue;
		if (!groups.has(account)) groups.set(account, { account, meetings: [], extra: {} });
		groups.get(account).meetings.push({ path: n.path, date, title: meetingTitle(n, s), fm: n.fm });
	}
	const rows = [...groups.values()];
	for (const g of rows) {
		g.meetings.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
		for (const c of columns) g.extra[c.label] = g.meetings.map((m) => text(m.fm?.[c.field])).find(Boolean) ?? "";
		for (const m of g.meetings) delete m.fm;
	}
	return rows.sort((a, b) => b.meetings[0].date.localeCompare(a.meetings[0].date) || a.account.localeCompare(b.account));
}

/**
 * The next customer meeting of each account on or after `from` ("YYYY-MM-DD"), up to `to`: a Map of account name to
 * `{ path, date, title }`, the earliest one.
 */
export function nextMeetings(notes, s, from, to) {
	const next = new Map();
	for (const n of notes) {
		if (!isMeeting(n, s)) continue;
		const account = text(n.fm?.[s.accountField]);
		const date = dayOf(n.fm?.[s.meetingDateField]);
		if (!account || !date || date < from || date > to) continue;
		const cur = next.get(account);
		if (!cur || date < cur.date) next.set(account, { path: n.path, date, title: meetingTitle(n, s) });
	}
	return next;
}

/** An account note's status ("active", "inactive"): the status field's value, "" when the note has none. */
export const accountStatus = (note, s) => (note ? text(note.fm?.[s.accountStatusField]) : "");

/** "SF-Opp-Owner:AE, SF-Account-Type:Type" to `[{ field, label }]` (a field without a label is its own label). */
export function parseColumns(spec) {
	return String(spec ?? "").split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
		const i = p.indexOf(":");
		return i < 0 ? { field: p, label: p } : { field: p.slice(0, i).trim(), label: p.slice(i + 1).trim() || p.slice(0, i).trim() };
	});
}

/** The target of a wikilink value ("[[Note|label]]", "[[Folder/Note.md]]") without folder or extension; a plain value as is. */
export function linkTarget(value) {
	const v = text(value);
	const m = /^\[\[([^\]|#]+)/.exec(v);
	return (m ? m[1] : v).split("/").pop().replace(/\.md$/, "").trim();
}

/**
 * Meetings recorded in two parts that still wait for a decision: meeting notes with the part-of field and without the
 * part-kept field, dated on or after `since`, newest first: `[{ path, title, date, firstPath, firstTitle }]`.
 */
export function splitParts(notes, s, since) {
	const byName = new Map(notes.map((n) => [n.basename, n]));
	return notes
		.filter((n) => isMeeting(n, s) && text(n.fm?.[s.partOfField]) && !isTrue(n.fm?.[s.partKeptField]))
		.map((n) => {
			const target = linkTarget(n.fm[s.partOfField]);
			const firstNote = byName.get(target);
			return {
				path: n.path, title: meetingTitle(n, s), date: dayOf(n.fm?.[s.meetingDateField]),
				firstPath: firstNote?.path ?? "", firstTitle: firstNote ? meetingTitle(firstNote, s) : target,
			};
		})
		.filter((p) => p.date && p.date >= since)
		.sort((a, b) => b.date.localeCompare(a.date));
}

const isTrue = (v) => v === true || /^(true|yes|1)$/i.test(text(v));

/** Meeting notes dated between `start` and `end` (both included). */
export const meetingsBetween = (notes, s, start, end) =>
	notes.filter((n) => { if (!isMeeting(n, s)) return false; const d = dayOf(n.fm?.[s.meetingDateField]); return d && d >= start && d <= end; });

/** The account note for an account name: the note under the accounts folder whose file name is the name. */
export function accountNote(accounts, name) {
	const want = String(name ?? "").trim().toLowerCase();
	return want ? accounts.find((n) => String(n.basename).toLowerCase() === want) ?? null : null;
}


/**
 * The prep note of an event among `notes` (the accounts folder's): a note of the prep type whose event-id field is the
 * event's id (or its series'), else one of the same day whose meeting field is the event's title (80% similar).
 */
export function prepNoteFor(ev, notes, s) {
	const ids = new Set([ev.id, baseId(ev.id)].filter(Boolean));
	let best = null;
	let score = 0.8;
	for (const n of notes) {
		if (text(n.fm?.[s.typeField]).toLowerCase() !== String(s.prepType).toLowerCase()) continue;
		const id = text(n.fm?.[s.eventIdField]);
		if (id && (ids.has(id) || ids.has(baseId(id)))) return n;
		if (id || dayOf(n.fm?.[s.meetingDateField]) !== ev.date) continue;
		const sc = similarity(ev.title, text(n.fm?.[s.prepMeetingField]));
		if (sc >= score) { best = n; score = sc; }
	}
	return best;
}

/** The accounts there are notes for: the notes named after the folder they are in ("Accounts/Active/Acme/Acme.md"), sorted. */
export function accountNames(notes) {
	const names = new Set();
	for (const n of notes) {
		const parts = String(n.path ?? "").split("/");
		if (parts.length > 1 && parts.at(-2) === n.basename) names.add(n.basename);
	}
	return [...names].sort((a, b) => a.localeCompare(b));
}
