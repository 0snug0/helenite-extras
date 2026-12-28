// An item's README, drawn as text. It is written by strangers, so it is never HTML here: `parse` turns the markdown into
// plain objects, and `drawReadme` makes a fixed set of elements from them (headings, paragraphs, lists, code, bold and
// https links) and fills them with textContent. Pictures, tags and comments are left out, a table becomes a list with a
// line per row, and any other link leaves its words.
import { codeBlock, openUrl } from "@helenite/ui-kit";

/** Lists and links inside each other deeper than this are text: a README must not be able to nest without end. */
const DEEPEST = 6;

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const UNDERLINE = /^ {0,3}(=+|-{2,})[ \t]*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])(?: +|$)(.*)$/;
const QUOTE = /^ {0,3}(?:> ?)+/;
const TABLE_RULE = /^ *\|? *:?-+:? *(?:\| *:?-+:? *)*\|? *$/;
const LINK_TARGET = /^ {0,3}\[[^\]]+\]:\s+\S/;
const COMMENT = /<!--[\s\S]*?(?:-->|$)/g;

const blank = (line) => line.trim() === "";
const starts = (line) => [FENCE, HEADING, RULE, ITEM, QUOTE].some((r) => r.test(line));

/** A table row's cells: split at each `|` that is not escaped or in code. */
function cells(line) {
	const out = [""];
	let code = false;
	for (let i = 0; i < line.length; i++) {
		if (line[i] === "`") code = !code;
		if (line[i] === "\\" && line[i + 1] === "|") { out[out.length - 1] += "|"; i++; } else if (line[i] === "|" && !code) out.push("");
		else out[out.length - 1] += line[i];
	}
	return out.map((c) => c.trim()).filter(Boolean);
}

/** A row as one line, without the cells that held only a picture. */
const row = (line) => cells(line).map((c) => inline(c)).filter((spans) => spans.length).flatMap((spans, i) => (i ? [{ text: " · " }, ...spans] : spans));

/** The lines without their comments; one shown in a code block stays. */
function withoutComments(text) {
	return text.split(/(^ {0,3}(?:```|~~~)[\s\S]*?(?:^ {0,3}(?:```|~~~)[ \t]*$|$(?![\s\S])))/m).map((part, i) => (i % 2 ? part : part.replace(COMMENT, ""))).join("");
}

function readList(lines, from, depth) {
	const [, indent, mark] = ITEM.exec(lines[from]);
	const ordered = /\d/.test(mark);
	const items = [];
	let i = from;
	while (i < lines.length) {
		const m = ITEM.exec(lines[i]);
		if (!m || RULE.test(lines[i]) || m[1].length > indent.length + 1 || /\d/.test(m[2]) !== ordered) break;
		const inner = [m[3]];
		const inside = m[1].length + 2;
		for (i++; i < lines.length; i++) {
			const line = lines[i];
			const depthOf = line.length - line.trimStart().length;
			if (blank(line)) {
				// A blank line ends the item unless what follows is still indented under it.
				const next = lines.slice(i + 1).find((l) => !blank(l));
				if (next === undefined || next.length - next.trimStart().length < inside) break;
			} else if (depthOf < inside && (starts(line) || blank(lines[i - 1]))) break;
			inner.push(line.slice(Math.min(depthOf, m[0].length - m[3].length)));
		}
		items.push(blocks(inner, depth + 1));
		while (i < lines.length && blank(lines[i])) i++;
	}
	const start = ordered ? Number.parseInt(mark, 10) : undefined;
	return [{ type: "list", ordered, start, items }, i];
}

function blocks(lines, depth = 0) {
	const out = [];
	let text = [];
	const flush = () => {
		const spans = inline(text.map((l) => l.trim()).join("\n"));
		if (spans.length) out.push({ type: "p", spans });
		text = [];
	};
	const heading = (level, title) => {
		const spans = inline(title);
		if (spans.length) out.push({ type: "heading", level, spans });
	};
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const fence = FENCE.exec(line);
		const head = HEADING.exec(line);
		if (fence) {
			flush();
			const close = new RegExp(`^ {0,3}${fence[1][0]}{${fence[1].length},}[ \\t]*$`);
			let end = i + 1;
			while (end < lines.length && !close.test(lines[end])) end++;
			out.push({ type: "code", text: lines.slice(i + 1, end).join("\n") });
			i = end;
		} else if (blank(line)) flush();
		else if (head) {
			flush();
			heading(head[1].length, head[2] ?? "");
		} else if (text.length && UNDERLINE.test(line)) {
			const title = text.join(" ");
			text = [];
			heading(line.includes("=") ? 1 : 2, title);
		} else if (RULE.test(line)) flush();
		else if (line.includes("|") && TABLE_RULE.test(lines[i + 1] ?? "") && lines[i + 1].includes("-")) {
			flush();
			const rows = [];
			for (i += 2; i < lines.length && lines[i].includes("|"); i++) rows.push(row(lines[i]));
			i--;
			const items = rows.filter((spans) => spans.length).map((spans) => [{ type: "p", spans }]);
			if (items.length) out.push({ type: "list", ordered: false, items });
		} else if (ITEM.test(line) && depth < DEEPEST) {
			flush();
			const [list, next] = readList(lines, i, depth);
			out.push(list);
			i = next - 1;
		} else if (!text.length && LINK_TARGET.test(line)) continue;
		else text.push(line.replace(QUOTE, "").replace(/^\[![A-Z]+\]\s*$/, ""));
	}
	flush();
	return out;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

function httpsUrl(text) {
	try {
		const url = new URL(text);
		return url.protocol === "https:" ? url.href : null;
	} catch {
		return null;
	}
}

/** Where the bracket at `from` closes, or -1. */
function closing(text, from) {
	let open = 0;
	for (let i = from; i < text.length; i++) {
		if (text[i] === "\\") i++;
		else if (text[i] === "[") open++;
		else if (text[i] === "]" && --open === 0) return i;
	}
	return -1;
}

const CODE = /(`+)(?!`)([\s\S]*?[^`])\1(?!`)/y;
const TARGET = /\(\s*<?([^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)|\[[^\]]*\]/y;
const STRONG = /(\*\*|__)(?=\S)([\s\S]*?\S)\1/y;
const EMPHASIS = /([*_])(?=[^\s*_])([^*_]*[^\s*_])\1(?![\w*])/y;
const ADDRESS = /<?(https:\/\/[^\s<>"'`)\]*]*[^\s<>"'`)\]*.,;:!?])>?/y;
const TAG = /<\/?[a-zA-Z][^<>]*>/y;
const ENTITY = /&(amp|lt|gt|quot|#39|nbsp);/y;
const at = (regex, text, i) => { regex.lastIndex = i; return regex.exec(text); };

/** A line's parts: { text }, { code }, { bold: parts } and { href, parts }. A link's own words hold no other link. */
function inline(text, depth = 0, linked = false) {
	const out = [];
	const say = (t) => { if (out.at(-1)?.text !== undefined) out.at(-1).text += t; else out.push({ text: t }); };
	const inner = (t, link = linked) => (depth < DEEPEST ? inline(t, depth + 1, link) : [{ text: t }]);
	for (let i = 0; i < text.length;) {
		const c = text[i];
		const word = /\w/.test(text[i - 1] ?? "");
		let m = null;
		if (c === "\\" && /[!-/:-@[-`{-~]/.test(text[i + 1] ?? "")) { say(text[i + 1]); i += 2; } else if (c === "`" && (m = at(CODE, text, i))) out.push({ code: m[2].trim() });
		else if (c === "[" || (c === "!" && text[i + 1] === "[")) {
			const open = c === "!" ? i + 1 : i;
			const close = closing(text, open);
			const target = close > 0 ? at(TARGET, text, close + 1) : null;
			if (target) {
				const href = linked ? null : httpsUrl(target[1] ?? "");
				const parts = c === "!" ? [] : inner(text.slice(open + 1, close), linked || Boolean(href));
				if (href && parts.length) out.push({ href, parts });
				else out.push(...parts);
				i = close + 1 + target[0].length;
			} else { say(c); i++; }
		} else if ((c === "*" || (c === "_" && !word)) && (m = at(STRONG, text, i))) out.push({ bold: inner(m[2]) });
		else if ((c === "*" || (c === "_" && !word)) && (m = at(EMPHASIS, text, i))) out.push(...inner(m[2]));
		else if (!linked && (c === "<" || (c === "h" && !word)) && (m = at(ADDRESS, text, i)) && httpsUrl(m[1])) out.push({ href: httpsUrl(m[1]), parts: [{ text: m[1] }] });
		else if (c === "<" && (m = at(TAG, text, i))) say(/^<br/i.test(m[0]) ? "\n" : "");
		else if (c === "&" && (m = at(ENTITY, text, i))) say(ENTITIES[m[1]]);
		else { say(c); i++; }
		if (m) i += m[0].length;
	}
	// Nothing but the space a picture or a tag left.
	return out.every((p) => p.text !== undefined && blank(p.text)) ? [] : out;
}

const wordsOf = (parts) => parts.map((p) => p.text ?? p.code ?? wordsOf(p.bold ?? p.parts)).join("");

/**
 * A README as what the page shows at first and what "Show more" adds. Left out: its first title, which the page already
 * has, and all under a "Development" heading. It stops before its second heading, or a later one when nothing but
 * headings came before that.
 */
export function parse(text) {
	const all = typeof text === "string" ? blocks(withoutComments(text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ")).split("\n")) : [];
	const kept = [];
	let under = 0;
	for (const block of all) {
		if (block.type === "heading") {
			if (under && block.level <= under) under = 0;
			if (!under && wordsOf(block.spans).trim().toLowerCase() === "development") under = block.level;
		}
		if (!under) kept.push(block);
	}
	const isHeading = (b) => b.type === "heading";
	const first = kept.findIndex(isHeading);
	const titled = first >= 0 && kept[first].level === 1;
	if (titled) kept.splice(first, 1);
	// A heading with nothing after it says nothing.
	while (kept.length && isHeading(kept.at(-1))) kept.pop();
	let headings = titled ? 1 : 0;
	const stop = kept.findIndex((b, i) => isHeading(b) && ++headings >= 2 && kept.slice(0, i).some((k) => !isHeading(k)));
	return stop < 0 ? { shown: kept, more: [] } : { shown: kept.slice(0, stop), more: kept.slice(stop) };
}

function drawParts(el, parts) {
	for (const part of parts) {
		if (part.text !== undefined) { el.append(part.text); continue; }
		const child = el.appendChild(el.ownerDocument.createElement(part.code !== undefined ? "code" : part.bold ? "strong" : "a"));
		if (part.code !== undefined) child.textContent = part.code;
		else drawParts(child, part.bold ?? part.parts);
		if (!part.href) continue;
		child.href = part.href;
		// Where it goes: the words are the author's and could say anything.
		child.title = part.href;
		child.addEventListener("click", (e) => { e.preventDefault(); openUrl(part.href); });
	}
}

/** Draws the blocks `parse` gave. */
export function drawReadme(el, list) {
	const make = (parent, tag) => parent.appendChild(parent.ownerDocument.createElement(tag));
	for (const block of list) {
		if (block.type === "code") codeBlock(el, block.text);
		else if (block.type === "list") {
			const ul = make(el, block.ordered ? "ol" : "ul");
			if (block.start > 1) ul.start = block.start;
			for (const item of block.items) drawReadme(make(ul, "li"), item);
		} else drawParts(make(el, block.type === "p" ? "p" : block.level <= 2 ? "h3" : "h4"), block.spans);
	}
}
