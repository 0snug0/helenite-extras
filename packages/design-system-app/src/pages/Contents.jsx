// The Components page's table of contents, ui-kit's `toc`. Wide, a panel beside the page with a filter, that folds
// under its head and hides; narrow, or once hidden, a column of ticks that shows the list while hovered or focused.
// Folded and hidden are kept in the app's store, so the page opens the way it was left.
import * as kit from "@helenite/ui-kit";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Kit, useLatest } from "../Kit.jsx";
import { SECTIONS } from "../sections.generated.js";

const KEY = "toc";

/** The sections whose title or id holds `query` (any case). */
export const matching = (query) => {
	const q = query.trim().toLowerCase();
	return q ? SECTIONS.filter((s) => s.title.toLowerCase().includes(q) || s.id.includes(q)) : SECTIONS;
};
const entries = (sections) => sections.map((s) => ({ id: s.id, text: s.title }));

/** `[{ collapsed, hidden }, update(patch)]`, read from and written to `store` (none in an embed). */
function useTocState(store) {
	const [state, setState] = useState({ collapsed: false, hidden: false });
	// A fold or hide the reader made before the saved state arrived wins over it.
	const touched = useRef(false);
	useEffect(() => {
		if (!store) return;
		let on = true;
		Promise.resolve(store.get(KEY))
			.catch(() => null)
			.then((saved) => {
				if (on && !touched.current && saved && typeof saved === "object") setState({ collapsed: Boolean(saved.collapsed), hidden: Boolean(saved.hidden) });
			});
		return () => {
			on = false;
		};
	}, [store]);
	const update = (patch) => {
		touched.current = true;
		setState((prev) => {
			const next = { ...prev, ...patch };
			if (store) Promise.resolve(store.set(KEY, next)).catch(() => {});
			return next;
		});
	};
	return [state, update];
}

/**
 * `wide`: the page has room for the panel. `active`: the section the reader is at. `jumps`: changes each time the page
 * goes to a part, to bring its entry into view. `select(id)`: an entry was chosen.
 */
export function Contents({ wide, active, jumps, select, store }) {
	const [state, update] = useTocState(store);
	const variant = wide && !state.hidden ? "panel" : "ticks";
	const [query, setQuery] = useState("");
	const toc = useRef(null);
	const latest = useLatest({ select, update, active, variant, state, query });

	useLayoutEffect(() => toc.current?.setActive(active), [active, jumps]);
	useLayoutEffect(() => {
		toc.current?.setVariant(variant);
		toc.current?.setCollapsed(state.collapsed);
	}, [variant, state.collapsed]);
	// The filter narrows the panel only: the ticks always stand for every section.
	useLayoutEffect(() => toc.current?.setItems(entries(variant === "panel" ? matching(query) : SECTIONS)), [variant, query]);

	return (
		<div class={`ds-toc is-${variant}${variant === "panel" && state.collapsed ? " is-collapsed" : ""}`}>
			{variant === "panel" && !state.collapsed && (
				<Kit
					class="ds-toc-search"
					deps={[]}
					draw={(el) => {
						kit.searchInput(el, { placeholder: "Filter components", value: latest.current.query, onSearch: setQuery });
					}}
				/>
			)}
			{/* Drawn again when the room changes: only a wide page offers to show the panel again. */}
			<Kit
				class="ds-toc-body"
				deps={[wide]}
				draw={(el) => {
					const now = latest.current;
					toc.current = kit.toc(el, {
						title: "Contents",
						items: entries(now.variant === "panel" ? matching(now.query) : SECTIONS),
						active: now.active,
						variant: now.variant,
						collapsed: now.state.collapsed,
						empty: "No component matches.",
						onSelect: (id) => latest.current.select(id),
						onCollapse: (collapsed) => latest.current.update({ collapsed }),
						onHide: () => latest.current.update({ hidden: true }),
						onShow: wide ? () => latest.current.update({ hidden: false }) : undefined,
					});
					return () => {
						toc.current = null;
					};
				}}
			/>
		</div>
	);
}
