// A docs site drawn with Helenite's parts, in three columns: the contents (Sidebar.jsx), the page with its breadcrumbs,
// Previous and Next and "Linked from" (Backlinks.jsx), and "On this page" (Outline.jsx), under a bar with docs.json's
// tabs and the search box (TopBar.jsx). Narrower, "On this page" becomes ticks and then a folded panel, and the
// contents open from the bar's button. The screen is the route: `{ page }` is a docs.json path, `at` a heading of it
// and `q` a search (the results take the page's place, Search.jsx). So the tab's Back and Forward buttons walk pages,
// heading jumps and searches, and a note can embed a page (```helenite-app <id> page=guides/start```).
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { breadcrumbs, card, emptyState } from "@helenite/ui-kit";
import { Backlinks } from "./Backlinks.jsx";
import { Outline } from "./Outline.jsx";
import { Part } from "./Part.jsx";
import { DocsContext, components } from "./components.jsx";
import { News, useNews } from "./News.jsx";
import { linkTarget, pageOfItem, resolvePage, tabOf, trailOf } from "./nav.js";
import { Missing, Pager } from "./Pager.jsx";
import { Results, useSearchBox } from "./Search.jsx";
import { Sidebar } from "./Sidebar.jsx";
import { TopBar } from "./TopBar.jsx";
import { sectionLink } from "./SectionLink.jsx";
import { decodeQuery, encodeQuery, search as find } from "./search.js";
import { scrollToHeading } from "./headings.js";
import { useScrollPerPage } from "./scroll.js";
import "./docs.css";

/**
 * The widths the layout changes at, for `useFormat(FORMATS)`: under 480px one column with "On this page" folded; from
 * 480px it is ticks; from 760px the contents sit beside the page; from 1040px "On this page" is a panel too.
 */
export const FORMATS = { narrow: 0, medium: 480, wide: 760, full: 1040 };

/**
 * `site` is the `docs:site` module ({ navigation, pages, redirects }); `route` and `go` come from useRoute, `format`
 * from `useFormat(FORMATS)`. `components` adds the app's own components to the renderer's (name them in the docs build
 * too: `docs({ components: ["Demo"] })`). `layout: "b"` is the comparison layout: no tabs, the whole contents in one
 * sidebar with search on top. `news` turns on "New in the docs" (News.jsx): its button, its list (`new` in the route)
 * and the contents' dots; never in a note's embed or the web export. `tools` are the app's icon buttons (`{ icon, label, pressed, onClick }`), drawn after search.
 */
export default function Docs({ api, site, route, go, format, components: extra, layout, tools, news: withNews }) {
	const { page, unknown } = resolvePage(route, site);
	const tab = page ? tabOf(site, page.path) : site.navigation.tabs.find((t) => t.id === route.page) ?? site.navigation.tabs[0] ?? null;
	const compact = format === "narrow" || format === "medium";
	const one = layout === "b";
	const q = decodeQuery(route.q).trim();
	const news = useNews(api, site, !!withNews && api.view?.placement !== "embed" && !api.view?.web);
	const listing = !!news && !q && route.new === "new";
	const at = q || listing ? "" : typeof route.at === "string" ? route.at : "";
	const [contents, setContents] = useState(false);
	useEffect(() => { if (!compact) setContents(false); }, [compact]);
	const ref = useRef(null);
	// A note's block for a section: the frame there is as tall as what it draws, so the docs scroll in a box of their own.
	const [boxed] = useState(() => api.view?.placement === "embed" && !!at);

	// Whatever else the route holds (the app's own keys, such as a layout) stays when the page changes.
	const { page: _page, at: _at, q: _q, feature: _feature, new: _new, ...keep } = route;
	const here = page ? { ...keep, page: page.path } : route.page ? { ...keep, page: route.page } : keep;
	// One set of actions for the life of the docs, always acting on the route as it is now: the parts are drawn once.
	const act = useRef({});
	act.current.open = (path, to) => {
		setContents(false);
		// The same heading again adds no step, so scroll to it here.
		if (page && path === page.path && to && to === at) scrollToHeading(ref.current, to);
		go({ ...keep, page: path, ...(to ? { at: to } : {}) });
	};
	act.current.follow = (href) => {
		const to = linkTarget(href, page?.path ?? "", site);
		if (!to) return;
		if (to.kind === "page") act.current.open(to.page, to.at ?? "");
		else if (to.kind === "app") api.workspace?.openApp?.(to.id);
		else if (to.kind === "url") api.workspace?.openUrl?.(to.url);
	};
	act.current.share = (id) => (page ? sectionLink(api, page.path, id) : null);
	// Typing replaces the route, the first character adds a step, an empty box shows the page that was open.
	act.current.search = (value) => {
		const next = value.trim();
		if (next === q) return;
		if (next) go({ ...here, q: encodeQuery(next) }, { replace: !!q });
		else go(here, { replace: true });
	};
	// The list of what is new is a step of its own; its button goes back to the page that was open.
	act.current.news = () => { setContents(false); go(listing ? here : { ...here, new: "new" }); };
	const open = useCallback((path, to) => act.current.open(path, to), []);
	const toggleNews = useCallback(() => act.current.news(), []);
	const button = useMemo(() => (news ? { count: news.count, open: listing, toggle: toggleNews } : null), [!news, news?.count, listing]); // eslint-disable-line react-hooks/exhaustive-deps
	// A page that is open has been read.
	const reading = page && !q && !listing ? page.path : "";
	useEffect(() => { if (reading && news?.ready) news.read(reading); }, [reading, news?.ready]); // eslint-disable-line react-hooks/exhaustive-deps
	const first = useCallback((v) => {
		const top = find(site, v.trim())[0];
		if (top) act.current.open(top.page, top.at);
	}, [site]);
	const search = useSearchBox(q, useCallback((v) => act.current.search(v), []), first);

	// An old `page=<group> feature=<id>` link, a bare tab id or a moved page: show the page under its own path.
	useEffect(() => {
		if (page && (route.feature || route.page !== page.path) && route.page) go({ ...keep, page: page.path, ...(route.at ? { at: route.at } : {}), ...(route.q ? { q: route.q } : {}), ...(route.new ? { new: route.new } : {}) }, { replace: true });
	}, [page?.path, route.page, route.feature]); // eslint-disable-line react-hooks/exhaustive-deps

	const ctx = useMemo(() => ({ follow: (href) => act.current.follow(href), share: (id) => act.current.share(id) }), []);
	const all = useMemo(() => ({ ...components, ...extra }), [extra]);
	// The results keep a scroll position of their own, so a page is where it was after a search.
	useScrollPerPage(ref, q ? "?search" : listing ? "?new" : page?.path ?? "");

	// A heading in the route: scroll to it once the page has drawn it (the page's text arrives a render later).
	useEffect(() => {
		if (!at || !page) return undefined;
		let tries = 0;
		let frame = 0;
		const attempt = () => { if (!scrollToHeading(ref.current, at) && ++tries < 20) frame = requestAnimationFrame(attempt); };
		attempt();
		// A picture above the heading pushes it down as it loads: scroll again, until the reader takes over.
		const root = ref.current;
		const again = () => scrollToHeading(root, at);
		const took = ["wheel", "touchstart", "pointerdown", "keydown"];
		const stop = () => { root.removeEventListener("load", again, true); for (const t of took) root.removeEventListener(t, stop); };
		root.addEventListener("load", again, true);
		for (const t of took) root.addEventListener(t, stop, { passive: true });
		return () => { cancelAnimationFrame(frame); stop(); };
	}, [page?.path, at]); // eslint-disable-line react-hooks/exhaustive-deps

	if (!site.pages.length) return <div class="hdocs-app hel-page" ref={ref}><Part draw={(el) => { emptyState(el, "No pages yet. Add one to docs.json."); }} /></div>;

	const onPage = !page || q || listing || (page.headings?.length ?? 0) < 2 ? null : format === "full" ? "panel" : format === "narrow" ? "fold" : "ticks";
	const jump = (id) => open(page.path, id);
	return (
		<DocsContext.Provider value={ctx}>
			<div class={boxed ? "hdocs-window" : "hel-contents"}>
				<div class={`hdocs-app is-${format} ${compact ? "is-folded" : "is-wide"}${one ? " is-layout-b" : ""}`} ref={ref}>
					{(compact || !one) && <TopBar site={site} tab={tab} compact={compact} short={format !== "full"} tools={tools} news={button} open={open} search={search} contents={contents} onContents={() => setContents((v) => !v)} />}
					<div class="hel-page hdocs-layout">
						{compact
							? contents && <Sidebar site={site} tab={tab} whole marked={news?.paths} active={listing ? null : page?.path ?? null} open={open} onClose={() => setContents(false)} />
							: (one || page) && <Sidebar site={site} tab={tab} whole={one} head={one} tools={tools} news={one ? button : null} marked={news?.paths} search={search} active={q || listing ? null : page?.path ?? null} open={open} />}
						{onPage === "fold" && <Outline key={page.path} page={page} at={at} mode="fold" onSelect={jump} />}
						{q ? <Results site={site} q={q} open={open} box={search} /> : listing ? <News news={news} open={open} /> : (
							<article class="hdocs-page">
								{page && <Crumbs site={site} path={page.path} open={open} />}
								{page ? <Page key={page.path} page={page} components={all} /> : <Missing first={site.pages[0]} open={open} unknown={unknown} />}
								{page && <Pager site={site} path={page.path} open={open} />}
								{page && <Backlinks site={site} page={page} open={open} />}
							</article>
						)}
						{onPage && onPage !== "fold" && <Outline key={page.path} page={page} at={at} mode={onPage} onSelect={jump} />}
					</div>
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
function Page({ page, components: all }) {
	const { Content } = page;
	return (
		<Part draw={(el) => card(el, { title: page.title, prose: true }).body} deps={[page.path]}>
			{page.description && <p class="hdocs-desc">{page.description}</p>}
			<Content components={all} />
		</Part>
	);
}
