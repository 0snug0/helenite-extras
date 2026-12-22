// The app the video is about: one view that draws itself for the width it has. scripts/demo-reactive/vault.mjs puts
// ui-kit.js (the bundled @helenite/ui-kit) beside it.
import { badge, button, emptyState, listRow, menu, responsive, segmented, setBridge, table } from "./ui-kit.js";

const FILTERS = ["All", "Reading", "Next", "Done"];
const TONES = { Reading: "accent", Next: "default", Done: "success" };
const make = (className, textContent = "") => Object.assign(document.createElement("div"), { className, textContent });
/** The narrowest width each layout is used from. */
const FORMATS = { compact: 0, list: 360, table: 480 };

export default async function mount(root, api) {
	setBridge(api);
	const notes = await api.notes.query({ from: "Books/**" });
	const books = notes
		.map((n) => ({ title: n.basename, author: String(n.frontmatter?.author ?? ""), status: String(n.frontmatter?.status ?? "Next"), order: Number(n.frontmatter?.order ?? 0) }))
		.sort((a, b) => a.order - b.order);
	let filter = "All";

	root.classList.add("reading");

	const pick = (value) => {
		filter = value;
		layout.redraw();
	};

	const header = (el, title) => {
		const head = make("reading-head");
		head.append(make("reading-title", title));
		el.append(head);
		return head;
	};

	/** The filters as a menu under the button, for a pane with no room for them. */
	const filterButton = (head) => {
		const { el } = button(head, {
			variant: "icon", icon: "list-filter", label: filter === "All" ? "Filter" : `Filter: ${filter}`, pressed: filter !== "All",
			onClick: () => {
				const r = el.getBoundingClientRect();
				void menu(FILTERS.map((f) => ({ title: f, checked: f === filter, onClick: () => pick(f) })), { x: r.left, y: r.bottom });
			},
		});
	};

	const layout = responsive(root, {
		formats: FORMATS,
		render: (el, format) => {
			const shown = filter === "All" ? books : books.filter((b) => b.status === filter);
			const head = header(el, format === "table" ? "Reading tracker" : "Books");
			if (format === "compact") {
				filterButton(head);
			} else {
				segmented(el, { ariaLabel: "Status", value: filter, options: FILTERS.map((f) => ({ value: f, text: f })), onChange: pick });
			}
			if (format === "table") {
				table(el, {
					columns: [
						{ key: "title", title: "Title", cell: (b) => b.title },
						{ key: "author", title: "Author", cell: (b) => b.author },
						{ key: "status", title: "Status", fit: true, cell: (b, td) => void badge(td, b.status, TONES[b.status]) },
					],
					rows: shown,
					empty: "No books here yet.",
				});
			} else if (shown.length) {
				for (const b of shown) listRow(el, { icon: "file-text", title: b.title, status: { text: b.status, tone: TONES[b.status] } });
			} else {
				emptyState(el, "No books here yet.", { variant: "pane" });
			}
		},
	});

	return () => {
		layout.stop();
		setBridge(null);
	};
}
