// A meeting note broken into what the Meeting page shows: its `###` sections, each with its `####` sub-sections, as
// blocks of inline tokens (markdown.js). Sections that repeat (the Zoom notes are written twice) are merged, empty
// bullets and HTML comments are dropped, and the sub-sections that matter most are tagged with a `tone`.
import { blocks, stripFrontmatter } from "./markdown.js";

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** How a section reads at a glance: what you owe, what was settled, or what is still open. */
export function toneOf(title) {
	const t = String(title).toLowerCase();
	if (/action item|next step|follow.?up/.test(t)) return "action";
	if (/decision|commitment/.test(t)) return "decision";
	if (/objection|gap|risk|pending|open question|concern/.test(t)) return "watch";
	return "";
}

const emptyBlock = (b) => (b.type === "list" ? !b.items.some((it) => it.some((t) => (t.text ?? "").trim() || t.children?.length)) : b.type === "p" && !b.inline.some((t) => (t.text ?? "").trim().replace(/^[-*+]$/, "") || t.children?.length));

function clean(list) {
	return list
		.map((b) => (b.type === "list" ? { ...b, items: b.items.filter((it) => it.some((t) => (t.text ?? "").trim() || t.children?.length)) } : b))
		.filter((b) => !emptyBlock(b));
}

/** The number of bullets in some blocks (a paragraph counts as none). */
export const countItems = (list) => list.reduce((n, b) => n + (b.type === "list" ? b.items.length : 0), 0);

/**
 * `[{ id, title, intro: blocks, subs: [{ id, title, tone, blocks }] }]` for a note's text, frontmatter and comments out.
 * Text before the first `###` heading is ignored; `##` and `#` headings count as sections when there is no `###`.
 */
export function parseMeeting(text) {
	const body = stripFrontmatter(text).replace(/<!--[\s\S]*?-->/g, "");
	const lines = body.split(/\r?\n/);
	const level = lines.some((l) => /^###\s/.test(l)) ? 3 : lines.some((l) => /^##\s/.test(l)) ? 2 : 1;
	const secRe = new RegExp(`^#{${level}}\\s+(.*?)\\s*#*\\s*$`);
	const subRe = new RegExp(`^#{${level + 1}}\\s+(.*?)\\s*#*\\s*$`);
	const sections = [];
	let sec = null;
	let sub = null;
	const push = (line) => { (sub ?? sec)?.lines.push(line); };
	for (const line of lines) {
		const s = secRe.exec(line);
		const u = subRe.exec(line);
		if (s) {
			sec = sections.find((x) => x.title.toLowerCase() === s[1].toLowerCase());
			if (!sec) { sec = { title: s[1], lines: [], subs: [] }; sections.push(sec); }
			sub = null;
		} else if (u && sec) {
			sub = sec.subs.find((x) => x.title.toLowerCase() === u[1].toLowerCase());
			if (!sub) { sub = { title: u[1], lines: [] }; sec.subs.push(sub); }
		} else push(line);
	}
	return sections
		.map((x) => ({
			id: slug(x.title),
			title: x.title,
			intro: clean(blocks(x.lines.join("\n"))),
			subs: x.subs.map((u) => ({ id: `${slug(x.title)}-${slug(u.title)}`, title: u.title, tone: toneOf(u.title), blocks: clean(blocks(u.lines.join("\n"))) })).filter((u) => u.blocks.length),
		}))
		.filter((x) => x.intro.length || x.subs.length);
}

/** "sarah.brufke@sysdig.com" to `{ name: "Sarah Brufke", email, internal }`; internal when the domain is in `internalDomains`. */
export function attendeeOf(email, internalDomains = ["sysdig.com"]) {
	const e = String(email ?? "").trim();
	const [local, domain = ""] = e.split("@");
	const name = local.split(/[._-]+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join(" ") || e;
	return { name, email: e, internal: internalDomains.includes(domain.toLowerCase()) };
}
