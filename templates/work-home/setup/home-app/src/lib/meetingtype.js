// What kind of meeting an event is, from its invite alone: the title, who is invited and who organizes it. A calendar
// sync that knows better sets the event's `kind`, which wins. Pure; the Today page draws the type's icon and line.
import { firstName } from "./timegrid.js";

/** The types, each with its Lucide icon and label. */
export const TYPES = Object.freeze({
	customer: { icon: "building-2", label: "Customer" },
	"customer-internal": { icon: "briefcase", label: "Customer-internal" },
	"1x1": { icon: "user", label: "1x1" },
	pod: { icon: "target", label: "Pod" },
	team: { icon: "users", label: "Team" },
	company: { icon: "megaphone", label: "Company" },
	interview: { icon: "id-card", label: "Interview" },
	partner: { icon: "handshake", label: "Partner" },
	event: { icon: "ticket", label: "Event" },
	focus: { icon: "lock", label: "Focus" },
	unknown: { icon: "calendar", label: "Meeting" },
});

// Title keywords, tried in this order (an event's "Booth Staff All-hands" is an event, not a company meeting).
const KEYWORDS = [
	["interview", /\b(interviews?|panel|debrief|candidates?)\b/i],
	["event", /\b(re:?invent|booth|reception|conference|summit)\b/i],
	["company", /\b(all[ -]hands|office hours|open enrollment|town hall)\b/i],
	["focus", /\b(focus|hold|block|DNS)\b/i],
	["pod", /\bpod\b/i],
	["team", /\b(forecast|pipeline|enablement|stand-?up)\b/i],
];
const PERSONAL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com"]);

/** Types with nothing to prep: the card shows no Prep button, and the bridge refuses one. */
export const NO_PREP = Object.freeze(["company", "focus"]);
export const hasPrep = (type) => !NO_PREP.includes(type);

/**
 * The prep request's args for a meeting: the event id (the matched meeting note's when the schedule has none), the
 * account shown, the meeting note and the type (left out when unknown, so the bridge works it out).
 */
export function prepArgs(ev, { eventId = "", account = "", meeting = "", type = "" } = {}) {
	return {
		eventId, title: ev.title, date: ev.date, start: ev.start,
		...(account ? { account } : {}), ...(meeting ? { meeting } : {}), ...(type && TYPES[type] && type !== "unknown" ? { type } : {}),
	};
}

/** The notice once a prep is written: "Pod prep is ready: <file>". */
export function prepReadyText(type, path, title) {
	const label = type && type !== "unknown" && TYPES[type] ? `${TYPES[type].label} prep` : "Prep";
	return path ? `${label} is ready: ${String(path).split("/").pop()}` : `${label} is ready for ${title}`;
}

/** A list setting ("a.com, b.com" or ["a.com"]) as lower-case items. */
export const listOf = (v) => (Array.isArray(v) ? v : String(v ?? "").split(",")).map((x) => String(x).trim().toLowerCase()).filter(Boolean);

const domainOf = (email) => String(email ?? "").toLowerCase().split("@")[1] ?? "";
/** A shared or resource calendar's address, not a person's. */
const isCalendar = (email) => /calendar\.google\.com$/.test(domainOf(email)) || /^(c_[0-9a-z]{16,}|.*_[0-9a-z]{16,})$/i.test(String(email ?? "").split("@")[0]);
const inDomains = (domain, list) => list.some((d) => domain === d || domain.endsWith(`.${d}`));

/** The calendar's own address: the attendee on the most events (every event of one's calendar lists oneself). */
export function selfOf(events = []) {
	const n = new Map();
	for (const ev of events) for (const a of new Set((ev.attendees ?? []).map((x) => String(x).toLowerCase()))) if (!isCalendar(a)) n.set(a, (n.get(a) ?? 0) + 1);
	let best = "";
	for (const [a, c] of n) if (c > (n.get(best) ?? 0)) best = a;
	return best;
}

/** The first account name (3 letters or more) the title holds as whole words, or "". */
export function accountInTitle(title, names = []) {
	const t = String(title ?? "").toLowerCase();
	for (const name of names) {
		const n = String(name).trim().toLowerCase();
		if (n.length < 3) continue;
		const at = t.indexOf(n);
		if (at >= 0 && !/[a-z0-9]/.test(t[at - 1] ?? "") && !/[a-z0-9]/.test(t[at + n.length] ?? "")) return name;
	}
	return "";
}

/** The people invited (shared calendars left out), as lower-case addresses. */
export const peopleOf = (ev) => (ev.attendees ?? []).map((a) => String(a).toLowerCase()).filter((a) => a.includes("@") && !isCalendar(a));

const SUFFIX = new Set(["co", "com", "gov", "org", "edu", "ac", "net"]);

/**
 * A name for a customer meeting with no account, from the first customer domain invited ("mail.agency.gov" to
 * "Agency"), or "". It is a guess: the card shows it with a "?" and asks for the real account.
 */
export function customerGuess(ev, o = {}) {
	const internal = listOf(o.internalDomains);
	if (!internal.length && domainOf(o.self)) internal.push(domainOf(o.self));
	const partners = listOf(o.partnerDomains);
	const d = peopleOf(ev).map(domainOf).find((x) => x && !inDomains(x, internal) && !inDomains(x, partners) && !PERSONAL.has(x));
	if (!d) return "";
	const parts = d.split(".");
	let i = parts.length - 2;
	if (i > 0 && SUFFIX.has(parts[i])) i--;
	const label = parts[Math.max(0, i)];
	return label ? label[0].toUpperCase() + label.slice(1) : "";
}

/**
 * The meeting's type (a key of TYPES). `o`: `{ internalDomains, partnerDomains, self, accountNames }`; without internal
 * domains, the domain of `self` is the internal one. The event's `account` (or an account name in its title) counts.
 */
export function classifyInvite(ev, o = {}) {
	if (ev.kind && TYPES[ev.kind]) return ev.kind;
	const title = String(ev.title ?? "");
	for (const [type, re] of KEYWORDS) if (re.test(title)) return type;
	const internal = listOf(o.internalDomains);
	if (!internal.length && domainOf(o.self)) internal.push(domainOf(o.self));
	const partners = listOf(o.partnerDomains);
	const people = peopleOf(ev);
	const outside = people.map(domainOf).filter((d) => d && !inDomains(d, internal) && !PERSONAL.has(d));
	if (outside.some((d) => !inDomains(d, partners))) return "customer";
	if (outside.length) return "partner";
	if (isCalendar(ev.organizer) && people.length) return "company";
	const account = ev.account || accountInTitle(title, o.accountNames);
	if (account) return /\bdemo\b/i.test(title) ? "customer" : "customer-internal";
	if (people.length === 0) return "unknown";
	if (people.length === 1) return "focus";
	if (people.length === 2) return "1x1";
	return "team";
}

/**
 * A card's second line: `{ icon, text }` for a type. `account` is the account shown (customer types), `self` the
 * calendar's own address (a 1x1 names the other person).
 */
export function contextOf(type, ev, { account = "", self = "" } = {}) {
	const t = TYPES[type] ?? TYPES.unknown;
	const me = String(self).toLowerCase();
	let text = t.label;
	if (type === "customer") text = account || t.label;
	else if (type === "customer-internal") text = account ? `${account} · internal` : t.label;
	else if (type === "1x1") {
		const other = peopleOf(ev).find((p) => p !== me) ?? ev.organizer;
		text = firstName(other) ? `1x1 · ${firstName(other)}` : t.label;
	} else if (type === "pod") text = firstName(ev.organizer || ev.owner) ? `Pod · ${firstName(ev.organizer || ev.owner)}` : t.label;
	return { icon: t.icon, text };
}
