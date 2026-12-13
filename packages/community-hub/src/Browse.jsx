// The list: search, kind, category and badge filters over rows. The filters live in App, so they survive a look at an
// entry; the toolbar is drawn once per list, so typing keeps the focus.
import { dropdown, emptyState, errorState, listRow, loadingState, searchInput, segmented, toolbar } from "@helenite/ui-kit";
import { BADGES, KINDS } from "./data.js";
import { chipsOf } from "./format.js";
import { Kit } from "./kit.jsx";

export function matches(entry, { q, kind, category, badge }) {
	if (kind !== "all" && entry.kind !== kind) return false;
	if (category && !entry.categories.includes(category)) return false;
	if (badge && entry.badge !== badge) return false;
	const text = [entry.name, entry.description, entry.author, entry.id, ...entry.categories].join(" ").toLowerCase();
	return q.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

function filters(el, entries, value, change) {
	const bar = toolbar(el, { label: "Filters" });
	searchInput(bar, { placeholder: "Search the Hub", value: value.q, onSearch: (q) => change({ q }) });
	const kinds = [["all", "All"], ["plugin", "Plugins"], ["app", "Apps"], ["theme", "Themes"]];
	if (entries.some((e) => e.kind === "design-system")) kinds.push(["design-system", "Design systems"]);
	segmented(bar, { ariaLabel: "Kind", value: value.kind, options: kinds.map(([id, text]) => ({ value: id, text })), onChange: (kind) => change({ kind }) });
	const categories = [...new Set(entries.flatMap((e) => e.categories))].sort();
	dropdown(bar, {
		label: "Category", value: value.category,
		options: [{ value: "", text: "Any category" }, ...categories.map((c) => ({ value: c, text: c }))],
		onChange: (category) => change({ category }),
	});
	dropdown(bar, {
		label: "Badge", value: value.badge,
		options: [{ value: "", text: "Any badge" }, ...Object.entries(BADGES).map(([id, b]) => ({ value: id, text: b.text }))],
		onChange: (badge) => change({ badge }),
	});
}

function rows(el, entries, value, open) {
	// A retired entry is not offered; its own screen still says so to whoever follows a link.
	const listed = entries.filter((e) => !e.deprecated);
	const found = listed.filter((e) => matches(e, value));
	if (!found.length) return void emptyState(el, listed.length ? "No matching entries." : "Nothing is listed yet.");
	for (const e of found) {
		const badge = BADGES[e.badge] ?? BADGES.community;
		const row = listRow(el, {
			title: e.name, sub: e.description, meta: e.version ? `v${e.version}` : undefined,
			status: { text: badge.text, tone: badge.tone, title: badge.title }, chips: chipsOf(e, KINDS), onClick: () => open(e.id),
		});
		row.dataset.id = e.id;
		row.title = e.description ? `${e.name}: ${e.description}` : e.name;
	}
}

export default function Browse({ data, value, change, retry, open }) {
	const entries = data.entries ?? [];
	return (
		<div class="ch-screen hel-page is-readable">
			<Kit draw={(el) => filters(el, entries, value, change)} deps={[data.entries]} />
			<Kit
				draw={(el) => {
					if (data.status === "loading") loadingState(el, "Loading the Hub…");
					else if (data.status === "error") errorState(el, "The Hub's list could not be loaded.", retry);
					else rows(el, entries, value, open);
				}}
				deps={[data, value]}
			/>
		</div>
	);
}
