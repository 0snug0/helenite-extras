// Just enough markdown for a review's Summary section: paragraphs, bullet lists, headings, **bold**, *italic*, `code`
// and [[wikilinks]]. The output is data (blocks of inline tokens), drawn as DOM nodes by the page: never as HTML.

/** The note's text without its frontmatter. */
export const stripFrontmatter = (text) => String(text ?? "").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

/** The body of the `## <name>` section (to the next heading of the same or a higher level), or "". */
export function section(text, name) {
	const lines = stripFrontmatter(text).split(/\r?\n/);
	const want = String(name).trim().toLowerCase();
	let level = 0;
	const out = [];
	for (const line of lines) {
		const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
		if (level) {
			if (h && h[1].length <= level) break;
			out.push(line);
		} else if (h && h[2].trim().toLowerCase() === want) level = h[1].length;
	}
	return out.join("\n").trim();
}

/** Inline tokens: `{ t: "text"|"code", text }`, `{ t: "link", target, text }` and `{ t: "bold"|"italic", children }`. */
export function inline(text) {
	const out = [];
	const re = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|(?<!\w)__([^_]+)__(?!\w)|\*([^*\s][^*]*)\*|(?<!\w)_([^_\s][^_]*)_(?!\w)|`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+)\)/g;
	let last = 0;
	for (const m of String(text ?? "").matchAll(re)) {
		if (m.index > last) out.push({ t: "text", text: text.slice(last, m.index) });
		if (m[1]) out.push({ t: "link", target: m[1].trim(), text: (m[2] ?? m[1].split("/").pop()).trim() });
		else if (m[3] || m[4]) out.push({ t: "bold", children: inline(m[3] ?? m[4]) });
		else if (m[5] || m[6]) out.push({ t: "italic", children: inline(m[5] ?? m[6]) });
		else if (m[7]) out.push({ t: "code", text: m[7] });
		else out.push({ t: "ext", text: m[8], url: m[9] });
		last = m.index + m[0].length;
	}
	if (last < String(text ?? "").length) out.push({ t: "text", text: text.slice(last) });
	return out;
}

/** Blocks: `{ type: "p", inline }`, `{ type: "h", level, inline }` and `{ type: "list", items: [inline] }`. */
export function blocks(text) {
	const out = [];
	let para = [];
	let list = null;
	const flush = () => {
		if (para.length) out.push({ type: "p", inline: inline(para.join(" ")) });
		para = [];
		if (list) out.push(list);
		list = null;
	};
	for (const raw of String(text ?? "").split(/\r?\n/)) {
		const line = raw.trimEnd();
		const h = /^(#{1,6})\s+(.*)$/.exec(line);
		const li = /^\s*[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line);
		if (!line.trim()) { flush(); continue; }
		if (h) { flush(); out.push({ type: "h", level: h[1].length, inline: inline(h[2]) }); continue; }
		if (li) {
			if (para.length) { out.push({ type: "p", inline: inline(para.join(" ")) }); para = []; }
			list ??= { type: "list", items: [] };
			list.items.push(inline(li[1]));
			continue;
		}
		if (list) { out.push(list); list = null; }
		para.push(line.trim());
	}
	flush();
	return out;
}
