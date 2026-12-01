// Where an email sends you, and when it can be put away. Pure functions over an email note's frontmatter and text:
//  - linksOf: the triage's `EMAIL LINKS` block (`- [Label](url)`), then links found in the thread, the attachments (open
//    through the Gmail thread) and, for a panel-interview prep, the calendar day and the Lever / scorecard hints.
//  - lateNotice / archiveDue: "I'm running a few minutes late" mail needs nothing from you; it is archived an hour after
//    it arrived. The triage marks it (`Late-Notice`, `Auto-Archive-At`); a regex over the subject and reason catches the
//    notes written before that existed.

const HOUR = 3600_000;
const CLIP = new RegExp(String.fromCodePoint(0x1f4ce) + "\\s*(.+)", "g"); // the paperclip the triage puts before an attachment

const block = (raw, name) => new RegExp(`<!--\\s*BEGIN EMAIL ${name}\\s*-->([\\s\\S]*?)<!--\\s*END EMAIL ${name}\\s*-->`).exec(String(raw ?? ""))?.[1] ?? "";
const url = (s) => { try { const u = new URL(s); return u.protocol === "http:" || u.protocol === "https:" ? u.href : ""; } catch { return ""; } };

/** A readable name for a link's host: "Lever", "Google Docs", "Zoom", else the host without `www.`. */
export function hostLabel(href) {
	let h = "";
	try { h = new URL(href).hostname.replace(/^www\./, ""); } catch { return href; }
	const known = [[/lever\.co$/, "Lever"], [/docs\.google\.com$/, "Google Docs"], [/drive\.google\.com$/, "Google Drive"], [/calendar\.google\.com$/, "Google Calendar"], [/zoom\.us$/, "Zoom"], [/atlassian\.net$/, "Jira"], [/salesforce\.com$|force\.com$/, "Salesforce"], [/sysdig\.com$/, "Sysdig"], [/linkedin\.com$/, "LinkedIn"], [/slack\.com$/, "Slack"], [/whistic\.com$/, "Whistic"]];
	return known.find(([re]) => re.test(h))?.[1] ?? h;
}

const frontValue = (fm, key) => { const v = fm?.[key] ?? fm?.[key.toLowerCase()]; return Array.isArray(v) ? v[0] : v; };
const when = (v) => { const t = typeof v === "number" ? v : Date.parse(String(v ?? "").replace(/^"|"$/g, "")); return Number.isFinite(t) ? t : 0; };

/** True when the note is marked as, or reads like, a "running a few minutes late" notice. */
export function lateNotice(fm, subject = "", reason = "") {
	const mark = frontValue(fm, "Late-Notice");
	if (mark === true || String(mark).toLowerCase() === "true") return true;
	const t = `${subject} ${reason}`;
	return /\brunning\s+(?:a\s+)?(?:(?:few|couple(?:\s+of)?|\d+|five|ten)\s+minutes?\s+)?(?:late|behind)\b|\b(?:few|couple of|\d+|five|ten)\s+minutes?\s+(?:late|behind)\b|\bjoin(?:ing)?\s+(?:a\s+(?:few\s+)?minutes?\s+)?late\b|\blate to (?:the |our )?(?:call|meeting)\b/i.test(t);
}

/** When a late notice may be archived (ms): `Auto-Archive-At` if set, else an hour after it was received; 0 when it isn't one. */
export function archiveAt(fm, received, subject, reason) {
	if (!lateNotice(fm, subject, reason)) return 0;
	return when(frontValue(fm, "Auto-Archive-At")) || (received ? received + HOUR : 0);
}

/** True for an open late notice whose hour has passed. */
export function archiveDue(row, fm, now = Date.now()) {
	if (row.status !== "open") return false;
	const at = archiveAt(fm, row.received, row.subject, row.reason);
	return at > 0 && at <= now;
}

const bullets = (text) => [...String(text).matchAll(/^\s*[-*]\s+\[([^\]]+)\]\(([^)\s]+)\)\s*$/gm)].map((m) => ({ label: m[1].trim(), href: url(m[2]) })).filter((l) => l.href);
const day = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(String(iso ?? "")) ? String(iso).replaceAll("-0", "-").split("-") : null;

/**
 * Links for the email, most useful first: `[{ label, href, kind }]` with kind "link", "gmail", "attachment" or "calendar".
 * `fm` is the note's frontmatter, `raw` its text.
 */
export function linksOf(fm, raw) {
	const out = [];
	const seen = new Set();
	const add = (label, href, kind = "link") => { const h = url(href); if (h && !seen.has(h)) { seen.add(h); out.push({ label, href: h, kind }); } };
	for (const l of bullets(block(raw, "LINKS"))) add(l.label, l.href);
	const gmail = url(String(frontValue(fm, "Gmail-Url") ?? ""));
	const thread = block(raw, "THREAD");
	for (const m of thread.matchAll(/https?:\/\/[^\s<>)\]]+[^\s<>)\].,;!?]/g)) {
		if (/mail\.google\.com|google\.com\/url|safelinks/.test(m[0])) continue;
		add(hostLabel(m[0]), m[0]);
	}
	if (gmail) for (const m of thread.matchAll(CLIP)) out.push({ label: `Attachment: ${m[1].trim().slice(0, 70)}`, href: gmail, kind: "attachment" });
	const panel = /panel interview|interview/i.test(String(frontValue(fm, "Subject") ?? ""));
	const due = day(frontValue(fm, "Due"));
	if (panel && due) add("Interview day on your calendar", `https://calendar.google.com/calendar/u/0/r/day/${due.join("/")}`, "calendar");
	if (gmail) out.push({ label: "Open thread in Gmail", href: gmail, kind: "gmail" });
	return out;
}
