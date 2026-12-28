// The docs' bar, one line, sticky at the top. Where the contents sit beside the page: the docs' name, docs.json's tabs
// (a tab opens its first page), the search box and the app's own icon buttons (`tools`). In a narrower pane: a
// "Contents" icon button that opens the whole contents above the page, the search box and the tools.
import { useLayoutEffect, useRef } from "preact/hooks";
import { button, tabs, toolbar } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { drawNewsButton } from "./News.jsx";
import { drawSearchBox } from "./Search.jsx";

const NO_TOOLS = [];

/** The app's own icon buttons (`{ icon, label, pressed, onClick }`), drawn into the bar or the sidebar's head. */
export function drawTools(parent, tools) {
	for (const t of tools) button(parent, { variant: "icon", icon: t.icon, label: t.label, pressed: t.pressed, onClick: t.onClick }).el.title = t.label;
}

/** The first page of a tab that is there to open. */
export const firstPage = (site, tab) => tab?.groups.flatMap((g) => g.entries).find((e) => e.page && site.pages.some((p) => p.path === e.page))?.page;

/**
 * `compact`: the contents are not beside the page. `short`: use a tab's `short` name. `contents`: the contents are
 * open above the page; `onContents` opens or closes them. `news` (`{ count, open, toggle }`) is the last button.
 * `search` is the docs' search box (Search.jsx).
 */
export function TopBar({ site, tab, compact, short, tools = NO_TOOLS, open, contents, onContents, search, news }) {
	const strip = useRef(null);
	const menu = useRef(null);
	const fresh = useRef(null);
	// After every draw, the bar's own redraws included.
	useLayoutEffect(() => { if (news) fresh.current?.set(news); });
	useLayoutEffect(() => strip.current?.setValue(tab?.id ?? ""), [tab?.id]);
	useLayoutEffect(() => {
		menu.current?.setPressed(!!contents);
		menu.current?.el.setAttribute("aria-expanded", String(!!contents));
	}, [contents]);
	// The bar is drawn once per layout; its controls call the latest `open` (it carries the route) and `onContents`.
	const act = useRef({ open, onContents, news });
	act.current = { open, onContents, news };
	return (
		<Part draw={(el) => {
			const bar = toolbar(el, { sticky: true, label: "Docs" });
			bar.classList.add("hdocs-bar");
			const several = site.navigation.tabs.length > 1;
			if (compact) {
				menu.current = button(bar, { variant: "icon", icon: "menu", label: "Contents", pressed: !!contents, onClick: () => act.current.onContents() });
				menu.current.el.title = "Contents";
				menu.current.el.setAttribute("aria-expanded", String(!!contents));
			} else {
				const name = bar.ownerDocument.createElement("span");
				name.className = "hdocs-name";
				name.textContent = site.navigation.name;
				name.title = site.navigation.name;
				bar.appendChild(name);
				if (several) {
					strip.current = tabs(bar, {
						tabs: site.navigation.tabs.map((t) => ({ id: t.id, text: short && t.short ? t.short : t.title })),
						value: tab?.id ?? "",
						onSelect: (id) => { const p = firstPage(site, site.navigation.tabs.find((t) => t.id === id)); if (p) act.current.open(p); },
					});
					// The web export (npm run build:web) draws each tab as a link to its first page.
					strip.current.el.querySelectorAll(".hel-tab").forEach((b, i) => { const p = firstPage(site, site.navigation.tabs[i]); if (p) b.dataset.href = `/${p}`; });
				}
			}
			const unbox = drawSearchBox(bar, search);
			if (!compact && !several) bar.lastElementChild.classList.add("hel-toolbar-end");
			drawTools(bar, tools);
			if (act.current.news) {
				fresh.current = drawNewsButton(bar, () => act.current.news.toggle());
				fresh.current.set(act.current.news);
			}
			// The columns stick just under the bar, whatever its height.
			const app = el.closest(".hdocs-app");
			const watch = typeof ResizeObserver === "function" && app ? new ResizeObserver(() => app.style.setProperty("--hdocs-top", `${bar.offsetHeight}px`)) : null;
			watch?.observe(bar);
			return { cleanup: () => { strip.current = null; menu.current = null; fresh.current = null; unbox(); watch?.disconnect(); app?.style.removeProperty("--hdocs-top"); } };
		}} deps={[compact, short, site, tools, !news]} />
	);
}
