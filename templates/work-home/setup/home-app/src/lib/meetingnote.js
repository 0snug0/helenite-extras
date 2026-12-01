// One note per meeting. The calendar's title opens it, and makes it when there is none; Prep writes its brief into the
// note's `### Prep` section instead of a separate prep note. The path and the frontmatter are the ones Work Bridge and
// the scribe use (`Meetings/YYYY/MM/YYYYMMDD-<title>.md`, matched by Event-id), so neither makes a second note.

const yamlStr = (v) => `"${String(v ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ")}"`;

/** A title as a file name part: no path or link characters, one line, at most 120 characters. */
export function safeName(title) {
	return String(title ?? "")
		.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
		.replace(/[\\/:*?"<>|#^[\]]/g, "-")
		.replace(/\s+/g, " ").trim().slice(0, 120).trim().replace(/[.\s]+$/, "") || "Unknown";
}

/** Where an event's meeting note goes: `<folder>/<yyyy>/<mm>/<yyyymmdd>-<title>.md`. */
export function meetingNotePath(ev, s) {
	const [y, m, d] = ev.date.split("-");
	return `${String(s.meetingsFolder).replace(/\/+$/, "")}/${y}/${m}/${y}${m}${d}-${safeName(ev.title)}.md`;
}

/** The text of a new meeting note: its frontmatter, the attendees and the empty sections the scribe and Prep fill. */
export function meetingNoteText(ev, s, { account = "" } = {}) {
	const people = (ev.attendees ?? []).map(String).filter((a) => a.includes("@") && !/calendar\.google\.com$/i.test(a));
	const lines = [
		"---",
		`${s.typeField}: ${s.meetingType}`,
		`${s.eventIdField}: ${yamlStr(ev.id)}`,
		`${s.titleField}: ${yamlStr(safeName(ev.title))}`,
		...(account ? [`SF-Account: ${yamlStr(account)}`] : []),
		`Attendees:${people.length ? `\n${people.map((a) => `  - ${a}`).join("\n")}` : " []"}`,
		`${s.meetingDateField}: ${ev.date}`,
		"---",
		"### Attendees",
		people.length ? people.map((a) => `* ${a}`).join("\n") : "* (none)",
		"### Agenda", "* ", "### Notes", "* ", "### Follow ups", "- [ ] ", "",
	];
	return lines.join("\n");
}

/** Has Prep written its brief into this meeting note? (Work Bridge sets the `Prepped` field when it finishes.) */
export const isPrepped = (note) => Boolean(String(note?.fm?.Prepped ?? "").trim());
