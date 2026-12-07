// A docs site drawn with Helenite's parts: docs.json's tabs in a sticky toolbar, the tab's contents (`ui.toc`) beside
// the page from 760px wide and folded above it when narrower, the page as one prose card, then Previous and Next.
// The screen is the route `{ page: "<docs.json path>" }`, so the tab's Back and Forward buttons walk the pages and a
// note can embed one (```helenite-app <id> page=guides/start```).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { card, emptyState, tabs, toc, toolbar } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { DocsContext, components } from "./components.jsx";
import { linkTarget, pageOfItem, resolvePage, tabOf, tocItems } from "./nav.js";
import { Missing, Pager } from "./Pager.jsx";
import { useScrollPerPage } from "./scroll.js";
import "./docs.css";

/**
 * `site` is the `docs:site` module ({ navigation, pages }); `route` and `go` come from useRoute, `format` from
 * useFormat ("narrow" under 480px, "medium", "wide" from 760px).
 */
export default function Docs({ api, site, route, go, format }) {
	const { page, unknown } = resolvePage(route, site);
	const tab = page ? tabOf(site, page.path) : site.navigation.tabs.find((t) => t.id === route.page) ?? site.navigation.tabs[0] ?? null;
	const wide = format === "wide";
	const narrow = format === "narrow";
	const open = (path) => go({ page: path });

	// An old `page=<group> feature=<id>` link, or a bare tab id: show the page under its own path.
	useEffect(() => {
		if (page && (route.feature || route.page !== page.path) && route.page) go({ page: page.path }, { replace: true });
	}, [page?.path, route.page, route.feature]); // eslint-disable-line react-hooks/exhaustive-deps

	const follow = (href) => {
		const to = linkTarget(href, page?.path ?? "", site);
		if (!to) return;
		if (to.kind === "page") open(to.page);
		else if (to.kind === "app") api.workspace?.openApp?.(to.id);
		else if (to.kind === "url") api.workspace?.openUrl?.(to.url);
	};
	const ctx = useMemo(() => ({ follow }), [page?.path]); // eslint-disable-line react-hooks/exhaustive-deps
	const ref = useRef(null);
	useScrollPerPage(ref, page?.path ?? "");

	if (!site.pages.length) return <div class="hdocs-app hel-page" ref={ref}><Part draw={(el) => { emptyState(el, "No pages yet. Add one to docs.json."); }} /></div>;

	return (
		<DocsContext.Provider value={ctx}>
			<div class={`hdocs-app ${wide ? "is-wide" : "is-folded"}`} ref={ref}>
				<TabBar site={site} tab={tab} narrow={narrow} open={open} />
				<div class="hel-page hdocs-layout">
					{tab && <Contents key={`${wide}`} site={site} tab={tab} active={page?.path ?? null} wide={wide} open={open} />}
					<article class="hdocs-page">
						{page ? <Page key={page.path} page={page} /> : <Missing first={site.pages[0]} open={open} unknown={unknown} />}
						{page && <Pager site={site} path={page.path} open={open} />}
					</article>
				</div>
			</div>
		</DocsContext.Provider>
	);
}

/** docs.json's tabs in a sticky toolbar; a tab opens its first page. Short names (`short`) where the pane is narrow. */
function TabBar({ site, tab, narrow, open }) {
	const strip = useRef(null);
	useLayoutEffect(() => strip.current?.setValue(tab?.id ?? ""), [tab?.id]);
	const first = (t) => t.groups.flatMap((g) => g.entries).find((e) => e.page && site.pages.some((p) => p.path === e.page))?.page;
	if (site.navigation.tabs.length < 2) return null;
	return (
		<Part draw={(el) => {
			const bar = toolbar(el, { sticky: true, label: "Sections" });
			strip.current = tabs(bar, {
				tabs: site.navigation.tabs.map((t) => ({ id: t.id, text: narrow && t.short ? t.short : t.title })),
				value: tab?.id ?? "",
				onSelect: (id) => { const p = first(site.navigation.tabs.find((t) => t.id === id)); if (p) open(p); },
			});
			// The web export (npm run build:web) draws each tab as a link to its first page.
			strip.current.el.querySelectorAll(".hel-tab").forEach((b, i) => { const p = first(site.navigation.tabs[i]); if (p) b.dataset.href = `/${p}`; });
			// The contents column sticks just under the toolbar, whatever height the toolbar wraps to.
			const app = el.closest(".hdocs-app");
			const watch = typeof ResizeObserver === "function" && app ? new ResizeObserver(() => app.style.setProperty("--hdocs-top", `${bar.offsetHeight}px`)) : null;
			watch?.observe(bar);
			return { cleanup: () => { strip.current = null; watch?.disconnect(); } };
		}} deps={[narrow, site]} />
	);
}

/** The tab's contents: a column beside the page when wide, a folded "Contents" panel above it when narrow. */
function Contents({ site, tab, active, wide, open }) {
	const handle = useRef(null);
	const [folded, setFolded] = useState(true);
	useLayoutEffect(() => handle.current?.setActive(active), [active]);
	const items = tocItems(site, tab);
	return (
		<nav class="hdocs-nav" aria-label="Contents">
			<Part draw={(el) => {
				handle.current = toc(el, {
					items, active, variant: "panel", title: wide ? tab.title : "Contents", collapsed: !wide && folded,
					onSelect: (id) => { open(pageOfItem(id)); if (!wide) setFolded(true); },
					...(wide ? {} : { onCollapse: (next) => setFolded(next) }),
				});
				return { cleanup: () => { handle.current = null; } };
			}} deps={[tab.id, wide, folded, site]} />
		</nav>
	);
}

/** One page: a prose card titled from its frontmatter, the description as a muted first line. */
function Page({ page }) {
	const { Content } = page;
	return (
		<Part draw={(el) => card(el, { title: page.title, prose: true }).body} deps={[page.path]}>
			{page.description && <p class="hdocs-desc">{page.description}</p>}
			<Content components={components} />
		</Part>
	);
}
