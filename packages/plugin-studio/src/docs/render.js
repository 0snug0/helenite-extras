// Draws the generated docs (docs.js) with ui-kit parts only: a framed code block with a Copy button, a table, a section
// heading, Design System links as buttons. Paragraphs and lists are plain text elements; the app has no CSS for them.
import * as kit from "@helenite/ui-kit";
import { resolveDocLink } from "./links.js";

export const DESIGN_SYSTEM = "design-system";

/** A plain element (a paragraph, a list, inline code). */
export function h(parent, tag, text) {
	const el = parent.ownerDocument.createElement(tag);
	if (text != null) el.textContent = text;
	parent.appendChild(el);
	return el;
}

/** Inline Markdown: `code`, **bold** and [links](href). A link to another guide calls `go`, a web link opens outside. */
export function inline(el, text, { api, guide, go }) {
	const re = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
	let at = 0;
	for (const m of text.matchAll(re)) {
		if (m.index > at) el.append(text.slice(at, m.index));
		at = m.index + m[0].length;
		if (m[1] != null) h(el, "code", m[1]);
		else if (m[2] != null) h(el, "strong", m[2]);
		else {
			const label = m[3].replace(/`/g, "");
			const href = m[4];
			const to = /^https?:\/\//.test(href) ? null : resolveDocLink(guide, href);
			if (/^https?:\/\//.test(href)) kit.button(el, { text: label, variant: "link", onClick: () => api.workspace.openUrl(href) });
			else if (to) kit.button(el, { text: label, variant: "link", onClick: () => go("guides", to) });
			else h(el, "code", label); // a file in the repository: named, not opened
		}
	}
	if (at < text.length) el.append(text.slice(at));
}

/** What a fence's language is called in a code block's head. */
const LANGS = { sh: "Shell", bash: "Shell", zsh: "Shell", ts: "TypeScript", tsx: "TypeScript", js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", css: "CSS", json: "JSON", yaml: "YAML", yml: "YAML", md: "Markdown", markdown: "Markdown", html: "HTML" };
export const langName = (lang) => LANGS[lang] ?? (lang ? lang.toUpperCase() : "");

/** Source code in a framed block: `title` (or else the label) in its head, and a Copy button there. Returns the `<pre>`. */
export function snippet(el, code, { label = "Code", title } = {}) {
	return kit.codeBlock(el, code, { label, title: title ?? label, onCopy: (text) => kit.copyText(text) });
}

/** One button per Design System page a section or example uses; each opens that page in the Design System app. */
export function designLinks(el, links, { api }) {
	if (!links?.length) return null;
	const bar = kit.toolbar(el, { label: "In the Design System" });
	kit.statusText(bar, "Design System:", "muted");
	for (const l of links) {
		const params = l.kind === "tokens" ? { page: "tokens" } : { page: "components", section: l.id };
		kit.button(bar, { text: l.title, icon: l.kind === "tokens" ? "palette" : "component", onClick: () => openDesignSystem(api, params) });
	}
	return bar;
}

export async function openDesignSystem(api, params) {
	try {
		await api.workspace.openApp(DESIGN_SYSTEM, { params });
	} catch {
		kit.notice("The Design System app is not in this project. It ships in helenite-extras under Apps/Design System.", { kind: "error" });
	}
}

/** A guide section's blocks. */
export function blocks(el, list, ctx) {
	for (const b of list) {
		if (b.heading) kit.sectionHeading(el, { title: b.heading.replace(/`/g, ""), level: 3 });
		else if (b.text != null) inline(h(el, "p"), b.text, ctx);
		else if (b.list) {
			const ul = h(el, "ul");
			for (const item of b.list) inline(h(ul, "li"), item, ctx);
		} else if (b.code != null) snippet(el, b.code, { title: langName(b.lang) || "Code" });
		else if (b.table) {
			const { head, rows } = b.table;
			kit.table(el, {
				columns: head.map((title, i) => ({ key: `c${i}`, title: title.replace(/`/g, ""), cell: (r, td) => inline(td, r[i] ?? "", ctx) })),
				rows,
			});
		}
	}
}
