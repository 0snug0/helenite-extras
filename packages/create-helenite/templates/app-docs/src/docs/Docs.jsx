// A docs site drawn with Helenite's parts, in three columns: the contents (Sidebar.jsx), the page with its breadcrumbs
// and Previous and Next, and "On this page" (OnPage.jsx), under a bar with docs.json's tabs and search (TopBar.jsx).
// Narrower, the right column becomes ticks and then a folded panel, and the contents open from the bar's button.
// The screen is the route `{ page: "<docs.json path>", section: "<heading id>" }`, so the tab's Back and Forward
// buttons walk the pages and the heading jumps, and a note can embed one (```helenite-app <id> page=guides/start```).
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { breadcrumbs, card, emptyState } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { DocsContext, components } from "./components.jsx";
import { linkTarget, pageOfItem, resolvePage, tabOf, trailOf } from "./nav.js";
import { Jump, OnPage, jumpTo, useActiveHeading } from "./OnPage.jsx";
import { Missing, Pager } from "./Pager.jsx";
import { Sidebar } from "./Sidebar.jsx";
import { TopBar } from "./TopBar.jsx";
import { useScrollPerPage } from "./scroll.js";
import "./docs.css";

/**
 * The widths the layout changes at, for `useFormat(FORMATS)`: under 480px one column with "On this page" folded; from
 * 480px it is ticks; from 760px the contents sit beside the page; from 1040px "On this page" is a panel too.
 */
export const FORMATS = { narrow: 0, medium: 480, wide: 760, full: 1040 };

const NONE = [];

/**
 * `site` is the `docs:site` module ({ navigation, pages, index }); `route` and `go` come from useRoute, `format` from
 * `useFormat(FORMATS)`. `components` adds the app's own components to the renderer's (name them in the docs build
 * too: `docs({ components: ["Demo"] })`). `layout: "b"` is the comparison layout: no tabs, the whole contents in one
 * sidebar with search on top. `tools` are the app's icon buttons (`{ icon, label, pressed, onClick }`), drawn after search.
 */
export default function Docs({ api, site, route, go, format, components: extra, layout, tools }) {
	const { page, unknown } = resolvePage(route, site);
	const tab = page ? tabOf(site, page.path) : site.navigation.tabs.find((t) => t.id === route.page) ?? site.navigation.tabs[0] ?? null;
	const compact = format === "narrow" || format === "medium";
	const one = layout === "b";
	const headings = page?.headings ?? NONE;
	const section = typeof route.section === "string" && headings.some((h) => h.id === route.section) ? route.section : "";
	const [contents, setContents] = useState(false);
	useEffect(() => { if (!compact) setContents(false); }, [compact]);

	// Whatever else the route holds (the app's own keys, such as a layout) stays when the page changes.
	const { page: _page, section: _section, feature: _feature, ...keep } = route;
	// One `open` for the life of the docs, always acting on the route as it is now: the parts are drawn once and keep it.
	const act = useRef({});
	// The heading to scroll to once its page is drawn: the one a link, a search result or the address asked for. A page
	// reached with Back or Forward asks for none, so it returns to where the reader left it.
	const pending = useRef(typeof route.section === "string" ? route.section : "");
	act.current.open = (path, to) => {
		pending.current = to ?? "";
		setContents(false);
		go({ ...keep, page: path, ...(to ? { section: to } : {}) });
	};
	const open = useCallback((path, to) => act.current.open(path, to), []);

	// An old `page=<group> feature=<id>` link, or a bare tab id: show the page under its own path.
	useEffect(() => {
		if (page && (route.feature || route.page !== page.path) && route.page) go({ ...keep, page: page.path, ...(section ? { section } : {}) }, { replace: true });
	}, [page?.path, route.page, route.feature]); // eslint-disable-line react-hooks/exhaustive-deps

	const ref = useRef(null);
	const jump = (id) => {
		open(page.path, id);
		jumpTo(ref.current, id); // the route may already name it (the same heading chosen twice)
	};
	act.current.follow = (href) => {
		const to = linkTarget(href, page?.path ?? "", site);
		if (!to) return;
		if (to.kind === "page") open(to.page, to.section);
		else if (to.kind === "anchor") { if (page && headings.some((h) => h.id === to.section)) jump(to.section); }
		else if (to.kind === "app") api.workspace?.openApp?.(to.id);
		else if (to.kind === "url") api.workspace?.openUrl?.(to.url);
	};
	const ctx = useMemo(() => ({ follow: (href) => act.current.follow(href) }), []);
	const all = useMemo(() => ({ ...components, ...extra }), [extra]);
	useScrollPerPage(ref, page?.path ?? "");
	const active = useActiveHeading(ref, headings, section, page?.path ?? "");
	const onPage = !page || headings.length < 2 ? null : format === "full" ? "panel" : format === "narrow" ? "fold" : "ticks";

	if (!site.pages.length) return <div class="hdocs-app hel-page" ref={ref}><Part draw={(el) => { emptyState(el, "No pages yet. Add one to docs.json."); }} /></div>;

	return (
		<DocsContext.Provider value={ctx}>
			<div class={`hdocs-app is-${format} ${compact ? "is-folded" : "is-wide"}${one ? " is-layout-b" : ""}`} ref={ref}>
				{(compact || !one) && <TopBar site={site} tab={tab} compact={compact} short={format !== "full"} tools={tools} open={open} contents={contents} onContents={() => setContents((v) => !v)} />}
				<div class="hel-page hdocs-layout">
					{compact
						? contents && <Sidebar site={site} tab={tab} whole active={page?.path ?? null} open={open} onClose={() => setContents(false)} />
						: (one || page) && <Sidebar site={site} tab={tab} whole={one} head={one} tools={tools} active={page?.path ?? null} open={open} />}
					{onPage === "fold" && <OnPage key={page.path} headings={headings} active={active} mode="fold" onSelect={jump} />}
					<article class="hdocs-page">
						{page && <Crumbs site={site} path={page.path} open={open} />}
						{page ? <Page key={page.path} page={page} components={all} section={section} pending={pending} /> : <Missing first={site.pages[0]} open={open} unknown={unknown} />}
						{page && <Pager site={site} path={page.path} open={open} />}
					</article>
					{onPage && onPage !== "fold" && <OnPage key={page.path} headings={headings} active={active} mode={onPage} onSelect={jump} />}
				</div>
			</div>
		</DocsContext.Provider>
	);
}

/** Where the page sits (`ui.breadcrumbs`): its tab, its group, then the page. An earlier step opens the first page under it. */
function Crumbs({ site, path, open }) {
	const act = useRef(open);
	act.current = open;
	return <Part draw={(el) => { breadcrumbs(el, { items: trailOf(site, path), onSelect: (id) => act.current(pageOfItem(id)) }).el.classList.add("hdocs-crumbs"); }} deps={[site, path]} />;
}

/** One page: a prose card titled from its frontmatter, the description as a muted first line. */
function Page({ page, components: all, section, pending }) {
	const { Content } = page;
	return (
		<Part draw={(el) => card(el, { title: page.title, prose: true }).body} deps={[page.path]}>
			{page.description && <p class="hdocs-desc">{page.description}</p>}
			<Content components={all} />
			<Jump section={section} pending={pending} />
		</Part>
	);
}
