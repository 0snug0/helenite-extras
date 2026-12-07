// Under a page: Previous and Next, in docs.json order across tabs (the first page has no Previous, the last no Next).
// And what shows for a route that names no page.
import { button, emptyState } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { neighbours } from "./nav.js";

export function Pager({ site, path, open }) {
	const { previous, next } = neighbours(site, path);
	if (!previous && !next) return null;
	return (
		<div class="hdocs-pager">
			<Part draw={(el) => {
				if (previous) button(el, { text: `Previous: ${previous.title}`, icon: "arrow-left", onClick: () => open(previous.path) }).el.classList.add("hdocs-previous");
				if (next) button(el, { text: `Next: ${next.title}`, icon: "arrow-right", onClick: () => open(next.path) }).el.classList.add("hdocs-next");
				// The web export (npm run build:web) draws these as plain links.
				for (const [b, p] of [[el.querySelector(".hdocs-previous"), previous], [el.querySelector(".hdocs-next"), next]]) if (b && p) b.dataset.href = `/${p.path}`;
			}} deps={[previous?.path, next?.path]} />
		</div>
	);
}

/** A route naming a page that is not in docs.json (an old link, a renamed page). */
export function Missing({ first, open }) {
	return (
		<Part draw={(el) => {
			const box = emptyState(el, "This page is not in the docs.");
			box.classList.add("hdocs-missing");
			if (first) button(box, { text: "Go to the first page", onClick: () => open(first.path) });
		}} deps={[first?.path]} />
	);
}
