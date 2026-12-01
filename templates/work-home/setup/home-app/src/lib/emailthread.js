// Turns an email note's generated blocks into data for a Gmail-like view: the messages of `EMAIL THREAD` (a list of
// `> [!quote]` callouts), the bullets of `EMAIL SUMMARY` and `EMAIL ACTIONS`, and a body split into paragraphs.
// Pure functions, no DOM: the page draws the result as nodes.

const block = (raw, name) => {
	const m = new RegExp(`<!--\\s*BEGIN EMAIL ${name}\\s*-->([\\s\\S]*?)<!--\\s*END EMAIL ${name}\\s*-->`).exec(String(raw ?? ""));
	return m ? m[1].trim() : "";
};

/** Bullet items of a generated block (`- item`), without the bold `**Due:**` line. */
export const bullets = (raw, name) => block(raw, name).split(/\r?\n/).map((l) => /^\s*[-*]\s+(.*)$/.exec(l)?.[1]?.trim()).filter(Boolean);

/** `Name <a@b.c>`, `"Name" <a@b.c>` or `a@b.c` as `{ name, email }`; the name falls back to the address's local part, title-cased. */
export function person(s) {
	const t = String(s ?? "").trim();
	const m = /^"?([^"<]*?)"?\s*<([^>]+)>$/.exec(t);
	const email = (m ? m[2] : /\S+@\S+/.exec(t)?.[0] ?? "").trim();
	let name = (m ? m[1] : "").trim();
	if (!name) {
		const local = (email || t).split("@")[0].replace(/[._-]+/g, " ").replace(/\d+/g, "").trim();
		name = local.replace(/\b\w/g, (c) => c.toUpperCase()) || t;
	}
	return { name, email };
}

/** Comma list of addresses; commas inside quotes or angle brackets don't split. */
const people = (s) => String(s ?? "").split(/,(?=(?:[^"<]|"[^"]*"|<[^>]*>)*$)/).map((x) => x.trim()).filter(Boolean).map(person);

/** Messages of the thread, oldest first: `{ n, from, date, to: [person], cc: [person], paras: [string] }`. */
export function thread(raw) {
	const text = block(raw, "THREAD");
	if (!text) return [];
	const msgs = [];
	let cur = null;
	for (const line of text.split(/\r?\n/)) {
		const head = /^>\s*\[!quote\][+-]?\s*(\d+)\.\s*(.*?)\s+·\s+(.*)$/.exec(line);
		if (head) { cur = { n: Number(head[1]), fromRaw: head[2], date: head[3].trim(), lines: [] }; msgs.push(cur); continue; }
		if (cur && line.startsWith(">")) cur.lines.push(line.replace(/^>\s?/, ""));
	}
	return msgs.map((m) => {
		let to = "", cc = "";
		const lines = [...m.lines];
		const meta = /^_?\s*To:\s*(.*?)(?:\s+·\s+Cc:\s*(.*?))?\s*_?$/.exec(lines[0] ?? "");
		if (meta) { to = meta[1]; cc = meta[2] ?? ""; lines.shift(); }
		return { n: m.n, from: person(m.fromRaw), date: m.date, to: people(to), cc: people(cc), paras: paragraphs(lines.join("\n")) };
	});
}

/**
 * Body text as paragraphs. Mail is hard-wrapped, so single newlines inside a paragraph become spaces; lists, quoted
 * lines (`>`) and short signature-like lines keep their breaks. Returns `{ text, quote?: true, list?: [string] }`.
 */
export function paragraphs(body) {
	const out = [];
	for (const chunk of String(body ?? "").replace(/\r/g, "").split(/\n{2,}/)) {
		const lines = chunk.split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim());
		if (!lines.length) continue;
		if (lines.every((l) => /^\s*[>|]/.test(l))) { out.push({ text: lines.map((l) => l.replace(/^\s*[>|]+\s?/, "")).join("\n"), quote: true }); continue; }
		if (lines.every((l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l))) { out.push({ list: lines.map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")) }); continue; }
		// a sign-off ("Thanks,") or a block of tiny lines (a signature) keeps its line breaks
		const short = lines.length > 1 && (/^\s*\S.{0,30}[,:]\s*$/.test(lines[0]) || lines.every((l) => l.trim().split(/\s+/).length <= 4));
		out.push({ text: short ? lines.join("\n") : lines.join(" ") });
	}
	return out;
}

/** Splits `text` into `{ text }` and `{ href, text }` pieces for URLs and e-mail addresses. */
export function linkify(text) {
	const out = [];
	let last = 0;
	for (const m of String(text ?? "").matchAll(/https?:\/\/[^\s<>)]+[^\s<>).,;!?]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) {
		if (m.index > last) out.push({ text: text.slice(last, m.index) });
		out.push({ text: m[0], href: m[0].includes("@") && !m[0].startsWith("http") ? `mailto:${m[0]}` : m[0] });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push({ text: text.slice(last) });
	return out;
}

/** Up to two initials for an avatar. */
export const initials = (name) => (String(name).match(/[A-Za-z0-9]+/g) ?? []).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";

/** A stable hue (0-359) for a name, so a sender keeps one avatar colour. */
export const hue = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
