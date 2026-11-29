// Examples: every snippet in the guides that uses a design-system part or token, for plugins, apps or themes, each
// copyable and linked to its guide section and its Design System pages. Params: kind=plugin|app|theme, q=<filter>.
import * as kit from "../../ui-kit.js";
import { EXAMPLES } from "../../docs.js";
import { designLinks, snippet } from "../../render.js";

const KINDS = [
	{ value: "plugin", text: "Plugins" },
	{ value: "app", text: "Vault apps" },
	{ value: "theme", text: "Themes" },
];
const isKind = (k) => KINDS.some((o) => o.value === k);

export default async function mount(host, ctx) {
	const { api } = ctx;
	kit.setBridge(api);
	let kind = "plugin";
	let query = "";
	const bar = kit.toolbar(host, { label: "Examples" });
	const seg = kit.segmented(bar, { label: "Show:", value: kind, options: KINDS, onChange: (v) => { kind = v; draw(); } });
	const search = kit.searchInput(bar, { placeholder: "Filter examples", onSearch: (q) => { query = q.trim().toLowerCase(); draw(); } });
	const count = kit.statusText(bar, "", "muted");
	const page = host.ownerDocument.createElement("div");
	page.className = "hel-page";
	host.appendChild(page);

	function draw() {
		page.replaceChildren();
		const shown = EXAMPLES.filter((e) => e.kind === kind && (!query || `${e.title}\n${e.guideTitle}\n${e.code}`.toLowerCase().includes(query)));
		count.textContent = `${shown.length} example${shown.length === 1 ? "" : "s"}`;
		if (!shown.length) {
			kit.emptyState(page, query ? `No example matches "${query}".` : "No examples of this kind yet.");
			return;
		}
		for (const e of shown) {
			const card = kit.card(page, { title: e.title });
			kit.statusText(card.head, e.derived ? `From ${e.guideTitle}, as a vault app` : `From ${e.guideTitle}`, "muted");
			const actions = snippet(card.body, e.code, { label: "Example" });
			kit.button(actions, { text: "Read in guide", variant: "link", onClick: () => ctx.go("guides", { guide: e.guide, section: e.section }) });
			designLinks(card.footer, e.links, { api });
		}
	}

	function apply(p = {}) {
		if (isKind(p.kind)) {
			kind = p.kind;
			seg.setValue?.(kind);
		}
		if (typeof p.q === "string") {
			query = p.q.toLowerCase();
			search.value = p.q;
		}
		draw();
	}

	const off = ctx.onParams((p) => apply(p ?? {}));
	apply(ctx.params ?? {});
	return () => {
		off?.();
		bar.remove();
		page.remove();
	};
}
