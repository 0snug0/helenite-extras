// A website drawn with Helenite's parts: the site's bar (name, page tabs, one primary button) sticky at the top, the
// page's sections under it, then the footer. The screen is the route `{ page }`, so the tab's Back and Forward buttons
// walk the pages and a note can embed one (```helenite-app <id> page=pricing```).
import { useMemo, useRef } from "preact/hooks";
import { button, emptyState } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { SiteContext, components } from "./sections.jsx";
import { linkTarget, pathOfPage, resolvePage } from "./links.js";
import { SiteBar } from "./SiteBar.jsx";
import { useScrollPerPage } from "./scroll.js";
import "./site.css";

/**
 * `data` is the `site:pages` module ({ site, pages }); `route` and `go` come from useRoute, `format` from useFormat
 * ("narrow" under 480px, "medium", "wide" from 760px).
 */
export default function Site({ api, data, route, go, format }) {
	const { site, pages } = data;
	const { page, unknown } = resolvePage(route, pages);
	const open = (name) => go({ page: name });
	const follow = (href) => {
		const to = linkTarget(href);
		if (!to) return;
		if (to.kind === "page") open(to.page);
		else if (to.kind === "app") api.workspace?.openApp?.(to.id);
		else if (to.kind === "url") api.workspace?.openUrl?.(to.url);
	};
	// `href` is a link's address for the web export, which turns buttons into plain links that work without script.
	const hrefOf = (href) => {
		const to = linkTarget(href);
		return to?.kind === "page" ? pathOfPage(to.page) : to?.kind === "url" ? to.url : null;
	};
	const ctx = useMemo(() => ({ follow, hrefOf }), [page?.page]); // eslint-disable-line react-hooks/exhaustive-deps
	const ref = useRef(null);
	useScrollPerPage(ref, page?.page ?? "");

	if (!pages.length) {
		return <div class="hsite hel-page" ref={ref}><Part draw={(el) => { emptyState(el, "No pages yet. Add one to content/site.json."); }} /></div>;
	}
	return (
		<SiteContext.Provider value={ctx}>
			<div class="hsite" ref={ref}>
				<SiteBar site={site} pages={pages} active={page?.page ?? null} narrow={format === "narrow"} open={open} follow={follow} hrefOf={hrefOf} />
				<main class="hsite-body">
					{page ? <Page key={page.page} page={page} /> : <Missing home={pages[0]} open={open} />}
					{site.footer && <footer class="hsite-foot">{site.name ? `${site.name}. ` : ""}{site.footer}</footer>}
				</main>
			</div>
		</SiteContext.Provider>
	);
}

/** One page: its sections, with plain Markdown between them drawn as prose. */
function Page({ page }) {
	const { Content } = page;
	return <article class="hsite-page"><Content components={components} /></article>;
}

/** A route naming a page that is not in site.json (an old link, a renamed page). */
function Missing({ home, open }) {
	return (
		<Part draw={(el) => {
			const box = emptyState(el, "This page is not in site.json");
			box.classList.add("hsite-missing");
			if (home) button(box, { text: "Home", icon: "home", onClick: () => open(home.page) }).el.dataset.href = pathOfPage(home.page);
		}} deps={[home?.page]} />
	);
}
