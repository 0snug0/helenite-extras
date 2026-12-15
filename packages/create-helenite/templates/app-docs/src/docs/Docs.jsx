// A docs site drawn with Helenite's parts: docs.json's tabs and a search box in a sticky toolbar, the tab's contents
// (`ui.toc`) beside the page from 760px wide and folded above it when narrower, the page as one prose card, Previous and
// Next, then "Linked from". "On this page" is a column at the right from 1040px and a folded panel under Contents below.
// The screen is the route: `{ page }` is a docs.json path, `at` a heading of it and `q` a search (the results take the
// page's place). So the tab's Back and Forward buttons walk pages, heading jumps and searches, and a note can embed a
// page (```helenite-app <id> page=guides/start```).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { card, emptyState, tabs, toc, toolbar } from "@helenite/ui-kit";
import { Backlinks } from "./Backlinks.jsx";
import { Outline } from "./Outline.jsx";
import { Part } from "./Part.jsx";
import { DocsContext, components } from "./components.jsx";
import { linkTarget, pageOfItem, resolvePage, tabOf, tocItems } from "./nav.js";
import { Missing, Pager } from "./Pager.jsx";
import { Results, drawSearchBox } from "./Search.jsx";
import { decodeQuery, encodeQuery } from "./search.js";
import { scrollToHeading } from "./headings.js";
import { useScrollPerPage } from "./scroll.js";
import "./docs.css";

/**
 * `site` is the `docs:site` module ({ navigation, pages, redirects }); `route` and `go` come from useRoute, `format`
 * from useFormat ("narrow" under 480px, "medium", "wide" from 760px, and "xwide" from 1040px where the app passes it).
 */
export default function Docs({ api, site, route, go, format }) {
	const { page, unknown } = resolvePage(route, site);
	const tab = page ? tabOf(site, page.path) : site.navigation.tabs.find((t) => t.id === route.page) ?? site.navigation.tabs[0] ?? null;
	const xwide = format === "xwide";
	const wide = xwide || format === "wide";
	const narrow = format === "narrow";
	const q = decodeQuery(route.q).trim();
	const at = q ? "" : route.at ?? "";
	const ref = useRef(null);
	const open = (path) => go({ page: path });
	const openAt = (path, id) => {
		// The same heading again adds no step, so scroll to it here.
		if (page && path === page.path && id === at && !q) scrollToHeading(ref.current, id);
		go(id ? { page: path, at: id } : { page: path });
	};

	// An old `page=<group> feature=<id>` link, a bare tab id or a moved page: show the page under its own path.
	useEffect(() => {
		if (page && (route.feature || route.page !== page.path) && route.page) go({ page: page.path, at: route.at, q: route.q }, { replace: true });
	}, [page?.path, route.page, route.feature]); // eslint-disable-line react-hooks/exhaustive-deps

	const follow = (href) => {
		const to = linkTarget(href, page?.path ?? "", site);
		if (!to) return;
		if (to.kind === "page") openAt(to.page, to.at ?? "");
		else if (to.kind === "app") api.workspace?.openApp?.(to.id);
		else if (to.kind === "url") api.workspace?.openUrl?.(to.url);
	};
	const ctx = useMemo(() => ({ follow }), [page?.path, at, q]); // eslint-disable-line react-hooks/exhaustive-deps
	// The results keep a scroll position of their own, so a page is where it was after a search.
	useScrollPerPage(ref, q ? "?search" : page?.path ?? "");

	// A heading in the route: scroll to it once the page has drawn it (the page's text arrives a render later).
	useEffect(() => {
		if (!at || !page) return undefined;
		let tries = 0;
		let frame = 0;
		const attempt = () => { if (!scrollToHeading(ref.current, at) && ++tries < 20) frame = requestAnimationFrame(attempt); };
		attempt();
		return () => cancelAnimationFrame(frame);
	}, [page?.path, at]); // eslint-disable-line react-hooks/exhaustive-deps

	// Search: typing replaces the route, the first character adds a step, an empty box shows the page that was open.
	const [boxOpen, setBoxOpen] = useState(false);
	const here = page ? { page: page.path } : route.page ? { page: route.page } : {};
	const live = useRef({});
	live.current = {
		q,
		onSearch(value) {
			const next = value.trim();
			if (next === q) return;
			if (next) go({ ...here, q: encodeQuery(next) }, { replace: !!q });
			else go(here, { replace: true });
		},
		onOpen: () => setBoxOpen(true),
		onClose() {
			setBoxOpen(false);
			if (q) go(here, { replace: true });
		},
	};

	if (!site.pages.length) return <div class="hdocs-app hel-page" ref={ref}><Part draw={(el) => { emptyState(el, "No pages yet. Add one to docs.json."); }} /></div>;

	const searching = narrow && (boxOpen || !!q);
	return (
		<DocsContext.Provider value={ctx}>
			<div class={`hdocs-app ${wide ? "is-wide" : "is-folded"}${xwide ? " is-xwide" : ""}`} ref={ref}>
				<TopBar site={site} tab={tab} narrow={narrow} searching={searching} live={live} open={open} />
				<div class="hel-page hdocs-layout">
					{tab && !(q && narrow) && (
						<div class="hdocs-nav">
							<Contents key={`${wide}`} site={site} tab={tab} active={q ? null : page?.path ?? null} wide={wide} open={open} />
							{page && !q && !xwide && <Outline key={page.path} page={page} at={at} column={false} onSelect={(id) => openAt(page.path, id)} />}
						</div>
					)}
					{q ? <Results site={site} q={q} openAt={(path, id) => { setBoxOpen(false); openAt(path, id); }} /> : (
						<article class="hdocs-page">
							{page ? <Page key={page.path} page={page} /> : <Missing first={site.pages[0]} open={open} unknown={unknown} />}
							{page && <Pager site={site} path={page.path} open={open} />}
							{page && <Backlinks site={site} page={page} open={open} />}
						</article>
					)}
					{page && !q && xwide && <Outline key={page.path} page={page} at={at} column onSelect={(id) => openAt(page.path, id)} />}
				</div>
			</div>
		</DocsContext.Provider>
	);
}

/**
 * The sticky toolbar: docs.json's tabs (a tab opens its first page; short names where the pane is narrow), then the
 * search box. Under 480px the box is an icon, and `searching` swaps the tabs for the box and a close button.
 * `live.current` holds the query and the search handlers of the latest render.
 */
function TopBar({ site, tab, narrow, searching, live, open }) {
	const strip = useRef(null);
	const input = useRef(null);
	const wasSearching = useRef(searching);
	useLayoutEffect(() => strip.current?.setValue(tab?.id ?? ""), [tab?.id]);
	// Back, Forward or a link changed the query: show it in the box. What the reader is typing is left alone.
	const q = live.current.q;
	useLayoutEffect(() => {
		const el = input.current;
		if (!el || el.value.trim() === q) return;
		el.value = q;
		el.dispatchEvent(new Event("input", { bubbles: true }));
	}, [q, narrow, searching]);
	// "/" puts the cursor in the search box, when no field has it.
	useEffect(() => {
		const doc = input.current?.ownerDocument ?? document;
		const onKey = (e) => {
			const on = doc.activeElement;
			if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || (on && (/^(?:INPUT|TEXTAREA|SELECT)$/.test(on.tagName) || on.isContentEditable))) return;
			e.preventDefault();
			if (input.current) input.current.focus();
			else live.current.onOpen();
		};
		doc.addEventListener("keydown", onKey);
		return () => doc.removeEventListener("keydown", onKey);
	}, []);
	const first = (t) => t.groups.flatMap((g) => g.entries).find((e) => e.page && site.pages.some((p) => p.path === e.page))?.page;
	return (
		<Part draw={(el) => {
			const bar = toolbar(el, { sticky: true, label: "Sections" });
			if (!searching && site.navigation.tabs.length > 1) {
				strip.current = tabs(bar, {
					tabs: site.navigation.tabs.map((t) => ({ id: t.id, text: narrow && t.short ? t.short : t.title })),
					value: tab?.id ?? "",
					onSelect: (id) => { const p = first(site.navigation.tabs.find((t) => t.id === id)); if (p) open(p); },
				});
				// The web export (npm run build:web) draws each tab as a link to its first page.
				strip.current.el.querySelectorAll(".hel-tab").forEach((b, i) => { const p = first(site.navigation.tabs[i]); if (p) b.dataset.href = `/${p}`; });
			}
			input.current = drawSearchBox(bar, {
				narrow, open: searching, value: live.current.q, focus: searching && !wasSearching.current,
				onSearch: (v) => live.current.onSearch(v), onOpen: () => live.current.onOpen(), onClose: () => live.current.onClose(),
			});
			wasSearching.current = searching;
			// The contents column sticks just under the toolbar, whatever height the toolbar wraps to.
			const app = el.closest(".hdocs-app");
			const watch = typeof ResizeObserver === "function" && app ? new ResizeObserver(() => app.style.setProperty("--hdocs-top", `${bar.offsetHeight}px`)) : null;
			watch?.observe(bar);
			return { cleanup: () => { strip.current = null; input.current = null; watch?.disconnect(); } };
		}} deps={[narrow, searching, site]} />
	);
}

/** The tab's contents: a column beside the page when wide, a folded "Contents" panel above it when narrow. */
function Contents({ site, tab, active, wide, open }) {
	const handle = useRef(null);
	const [folded, setFolded] = useState(true);
	useLayoutEffect(() => handle.current?.setActive(active), [active]);
	const items = tocItems(site, tab);
	return (
		<Part draw={(el) => {
			handle.current = toc(el, {
				items, active, variant: "panel", title: wide ? tab.title : "Contents", collapsed: !wide && folded,
				onSelect: (id) => { open(pageOfItem(id)); if (!wide) setFolded(true); },
				...(wide ? {} : { onCollapse: (next) => setFolded(next) }),
			});
			return { cleanup: () => { handle.current = null; } };
		}} deps={[tab.id, wide, folded, site]} />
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
