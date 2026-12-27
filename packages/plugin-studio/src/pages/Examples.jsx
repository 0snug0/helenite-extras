// Examples: every snippet in the guides that uses a design-system part or token, for plugins, apps or themes, each
// copyable and linked to its guide section and its Design System pages. Route: kind=plugin|app|theme (a screen). The
// filter is not a screen: it stays while the page is open and is not in the route.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { button, card, emptyState, searchInput, segmented, statusText, toolbar } from "@helenite/ui-kit";
import { EXAMPLES } from "../docs/docs.js";
import { designLinks, langName, snippet } from "../docs/render.js";
import { Kit } from "../kit.jsx";

const KINDS = [
	{ value: "plugin", text: "Plugins" },
	{ value: "app", text: "Project apps" },
	{ value: "theme", text: "Themes" },
];
const kindOf = (k) => (KINDS.some((o) => o.value === k) ? k : "plugin");

export default function Examples({ api, params, go, open }) {
	const kind = kindOf(params.kind);
	const [query, setQuery] = useState("");
	const q = query.trim().toLowerCase();
	const shown = EXAMPLES.filter((e) => e.kind === kind && (!q || `${e.title}\n${e.guideTitle}\n${e.code}`.toLowerCase().includes(q)));

	// The bar is drawn once per kind, so typing in the search box never loses focus; the count beside it follows.
	const count = useRef(null);
	const counted = `${shown.length} example${shown.length === 1 ? "" : "s"}`;
	useLayoutEffect(() => { if (count.current) count.current.textContent = counted; }, [counted]);
	const bar = (el) => {
		const t = toolbar(el, { label: "Examples" });
		segmented(t, { label: "Show:", value: kind, options: KINDS, onChange: (v) => go({ kind: v }) });
		searchInput(t, { placeholder: "Filter examples", value: query, onSearch: setQuery });
		count.current = statusText(t, counted, "muted");
		count.current.classList.add("hel-toolbar-end");
	};

	const list = (page) => {
		if (!shown.length) {
			emptyState(page, q ? `No example matches "${query.trim()}".` : "No examples of this kind yet.");
			return;
		}
		for (const e of shown) {
			const c = card(page, { title: e.title });
			statusText(c.head, e.derived ? `From ${e.guideTitle}, as a project app` : `From ${e.guideTitle}`, "muted");
			snippet(c.body, e.code, { label: "Example", title: langName(e.lang) });
			designLinks(c.footer, e.links, { api });
			const read = button(c.footer, { text: "Read in guide", icon: "book-open", variant: "link", onClick: () => open("guides", { guide: e.guide, section: e.section }) });
			read.el.classList.add("hel-toolbar-end");
		}
	};

	return (
		<div class="hel-page is-readable">
			<Kit draw={bar} deps={[kind]} />
			<Kit draw={list} deps={[kind, q]} />
		</div>
	);
}
