// Components page: one part at a time, live above the code that draws it. Wide, a filterable list of the parts sits
// beside the demo, each scrolling on its own; narrower, a dropdown with Previous and Next takes its place. Which part
// is shown is the route's `section`, so Back and Forward walk them.
import * as kit from "@helenite/ui-kit";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { drawDemo, catchLate } from "../demo.js";
import { useFormat } from "../helenite/index.jsx";
import { Kit, useLatest } from "../Kit.jsx";
import { SECTIONS } from "../sections.generated.js";

const FORMATS = { narrow: 0, wide: 720 };
export const indexOf = (id) => SECTIONS.findIndex((s) => s.id === id);
/** The sections whose title or id holds `query` (any case). */
export const matching = (query) => {
	const q = query.trim().toLowerCase();
	return q ? SECTIONS.filter((s) => s.title.toLowerCase().includes(q) || s.id.includes(q)) : SECTIONS;
};

export function Components({ section, pick }) {
	const [ref, format] = useFormat(FORMATS);
	const index = Math.max(0, indexOf(section));
	const s = SECTIONS[index];
	// An unknown or missing section names the first in the route, without adding a step to the history.
	useEffect(() => {
		if (section !== s.id) pick(s.id, true);
	}, [section, s.id]); // eslint-disable-line react-hooks/exhaustive-deps

	// Section id -> { draft, ran }: what is in the editor and what was last run, kept while the app is open.
	const edits = useRef(new Map()).current;
	const edit = edits.get(s.id) ?? { draft: s.code, ran: null };
	edits.set(s.id, edit);
	// The preview on screen; what its code throws later is shown in it.
	const views = useRef({ current: null }).current;
	useEffect(() => catchLate(() => views.current), [views]);

	return (
		<div ref={ref} class={`ds-components is-${format}`}>
			{format === "wide" ? <Nav current={s.id} pick={pick} /> : <Stepper index={index} pick={pick} />}
			<div class="ds-demo">
				<Kit deps={[s.id]} draw={(el) => drawDemo(el, s, edit, views)} />
			</div>
		</div>
	);
}

/** The list of parts, with a filter. Rows are drawn per filter; choosing one only moves the highlight, so the list keeps its scroll. */
function Nav({ current, pick }) {
	const [query, setQuery] = useState("");
	const latest = useLatest(pick);
	const list = useRef(null);
	const shown = matching(query);

	useLayoutEffect(() => {
		const rows = list.current?.querySelectorAll(".hel-list-row") ?? [];
		for (const row of rows) {
			const on = row.dataset.section === current;
			row.classList.toggle("is-active", on);
			if (on) row.setAttribute("aria-current", "true");
			else row.removeAttribute("aria-current");
			if (on) row.scrollIntoView?.({ block: "nearest" });
		}
	}, [current, query]);

	return (
		<nav class="ds-nav" aria-label="Components">
			<Kit
				class="ds-nav-search"
				deps={[]}
				draw={(el) => {
					kit.searchInput(el, { placeholder: "Filter components", value: query, onSearch: setQuery });
				}}
			/>
			<div class="ds-nav-list" ref={list}>
				<Kit
					deps={[query]}
					draw={(el) => {
						if (!shown.length) return void kit.emptyState(el, "No component matches.", { variant: "inline" });
						for (const item of shown) {
							const row = kit.listRow(el, { title: item.title, onClick: () => latest.current(item.id) });
							row.dataset.section = item.id;
						}
					}}
				/>
			</div>
		</nav>
	);
}

/** A dropdown of the parts with Previous and Next, for a narrow pane. */
function Stepper({ index, pick }) {
	const latest = useLatest({ index, pick });
	const parts = useRef(null);
	useLayoutEffect(() => {
		const p = parts.current;
		if (!p) return;
		p.choose.setValue(SECTIONS[index].id);
		p.prev.setDisabled(index === 0);
		p.next.setDisabled(index === SECTIONS.length - 1);
	}, [index]);
	const step = (by) => latest.current.pick(SECTIONS[latest.current.index + by].id);

	return (
		<Kit
			class="ds-stepper"
			deps={[]}
			draw={(el) => {
				const bar = kit.toolbar(el, { label: "Components" });
				parts.current = {
					choose: kit.dropdown(bar, {
						label: "Component",
						options: SECTIONS.map((s) => ({ value: s.id, text: s.title })),
						value: SECTIONS[index].id,
						onChange: (id) => latest.current.pick(id),
					}),
					prev: kit.button(bar, { variant: "icon", icon: "chevron-left", label: "Previous component", onClick: () => step(-1) }),
					next: kit.button(bar, { variant: "icon", icon: "chevron-right", label: "Next component", onClick: () => step(1) }),
				};
				parts.current.prev.setDisabled(index === 0);
				parts.current.next.setDisabled(index === SECTIONS.length - 1);
				return () => {
					parts.current = null;
				};
			}}
		/>
	);
}
