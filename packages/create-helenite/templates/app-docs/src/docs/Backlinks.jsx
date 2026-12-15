// "Linked from": the pages that link to this one, from the build's index. A folded `ui.listGroup` with a count, under
// Previous and Next. Not drawn when nothing links to the page.
import { listGroup, listRow } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { backlinks } from "./nav.js";

export function Backlinks({ site, page, open }) {
	const rows = backlinks(site, page);
	if (!rows.length) return null;
	return (
		<div class="hdocs-backlinks">
			<Part draw={(el) => {
				const group = listGroup(el, { title: "Linked from", count: rows.length, collapsed: true });
				for (const r of rows) {
					const row = listRow(group.body, { title: r.title, meta: r.tab, onClick: () => open(r.path) });
					// The web export (npm run build:web) draws each row as a plain link.
					row.dataset.href = `/${r.path}`;
				}
			}} deps={[page.path, site]} />
		</div>
	);
}
