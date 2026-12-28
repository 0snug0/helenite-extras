// The list: search, kind, category and badge filters and a sort over rows. They live in App, so they survive a look at an
// entry; the toolbar is drawn once per list (and again after "Clear filters"), so typing keeps the focus.
import { button, dropdown, emptyState, errorState, listRow, loadingState, searchInput, segmented, toolbar } from "@helenite/ui-kit";
import { BADGES, KINDS } from "./data.js";
import { agoText, chipsOf } from "./format.js";
import { Kit } from "./kit.jsx";

export function matches(entry, { q, kind, category, badge }) {
	if (kind !== "all" && entry.kind !== kind) return false;
	if (category && !entry.categories.includes(category)) return false;
	if (badge && entry.badge !== badge) return false;
	const text = [entry.name, entry.description, entry.author, entry.id, ...entry.categories].join(" ").toLowerCase();
	return q.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

const time = (e) => Date.parse(e.released ?? "") || 0;
// Newest version first, those without a date last; ties, and the other order, go by name.
const ORDERS = {
	new: (a, b) => time(b) - time(a) || a.name.localeCompare(b.name),
	name: (a, b) => a.name.localeCompare(b.name),
};
/** What "Clear filters" goes back to; the sort is not a filter. */
const NO_FILTERS = { q: "", kind: "all", category: "", badge: "" };

function filters(el, entries, value, change) {
	const bar = toolbar(el, { label: "Filters" });
	searchInput(bar, { placeholder: "Search the Hub", value: value.q, onSearch: (q) => change({ q }) });
	const kinds = [["all", "All"], ["plugin", "Plugins"], ["app", "Apps"], ["theme", "Themes"]];
	if (entries.some((e) => e.kind === "design-system")) kinds.push(["design-system", "Design systems"]);
	segmented(bar, { ariaLabel: "Kind", value: value.kind, options: kinds.map(([id, text]) => ({ value: id, text })), onChange: (kind) => change({ kind }) });
	const categories = [...new Set(entries.flatMap((e) => e.categories))].sort();
	// A menu with one choice filters nothing.
	if (categories.length > 1)
		dropdown(bar, {
			label: "Category", value: value.category,
			options: [{ value: "", text: "Any category" }, ...categories.map((c) => ({ value: c, text: c }))],
			onChange: (category) => change({ category }),
		});
	if (new Set(entries.map((e) => e.badge)).size > 1)
		dropdown(bar, {
			label: "Badge", value: value.badge,
			options: [{ value: "", text: "Any badge" }, ...Object.entries(BADGES).map(([id, b]) => ({ value: id, text: b.text }))],
			onChange: (badge) => change({ badge }),
		});
	dropdown(bar, {
		label: "Sort", value: value.sort,
		options: [{ value: "new", text: "Newest version" }, { value: "name", text: "Name" }],
		onChange: (sort) => change({ sort }),
	});
}

function rows(el, listed, value, open, change) {
	const found = listed.filter((e) => matches(e, value)).sort(ORDERS[value.sort]);
	if (!listed.length) return void emptyState(el, "Nothing is listed yet.");
	if (!found.length) {
		emptyState(el, "No matching entries.");
		const actions = toolbar(el, { label: "No matching entries" });
		actions.classList.add("ch-clear");
		button(actions, { text: "Clear filters", onClick: () => change({ ...NO_FILTERS, cleared: value.cleared + 1 }) });
		return;
	}
	for (const e of found) {
		const badge = BADGES[e.badge] ?? BADGES.community;
		const row = listRow(el, {
			title: e.name, sub: e.description, subLines: 2, meta: agoText(e.released) ?? (e.version ? `v${e.version}` : undefined),
			status: { text: badge.text, tone: badge.tone, title: badge.title }, chips: chipsOf(e, KINDS), onClick: () => open(e.id),
		});
		row.dataset.id = e.id;
		row.title = e.description ? `${e.name}: ${e.description}` : e.name;
	}
}

export default function Browse({ data, value, change, retry, open }) {
	// A retired entry is not offered, nor are its categories; its own screen still says so to whoever follows a link.
	const entries = (data.entries ?? []).filter((e) => !e.deprecated);
	return (
		<div class="ch-screen hel-page is-readable">
			<Kit draw={(el) => filters(el, entries, value, change)} deps={[data.entries, value.cleared]} />
			<Kit
				draw={(el) => {
					if (data.status === "loading") loadingState(el, "Loading the Hub…");
					else if (data.status === "error") errorState(el, "The Hub's list could not be loaded.", retry);
					else rows(el, entries, value, open, change);
				}}
				deps={[data, value]}
			/>
		</div>
	);
}
