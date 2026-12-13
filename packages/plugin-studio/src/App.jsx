// Plugin Studio: guides and examples for building plugins, vault apps and themes with the design system, a form that
// makes a new one, a design-system check of a project (linked to the Design System app) and its listing on the
// Community Hub.
// Five pages behind the nav tabs. The screen is the route (`page` plus the page's own keys), so the tab's Back and
// Forward buttons walk the pages, a guide's sections, the kinds of example, the Create form's steps and the checked
// or published project, and a note can link to any of them (```helenite-app plugin-studio page=create kind=app```).
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { setBridge, tabs, toolbar } from "@helenite/ui-kit";
import { useApi, useRoute } from "./helenite/index.jsx";
import { Kit, pageStore, useStored } from "./kit.jsx";
import Guides from "./pages/Guides.jsx";
import Examples from "./pages/Examples.jsx";
import Create from "./pages/Create.jsx";
import Check from "./pages/Check.jsx";
import Publish from "./pages/Publish.jsx";

// "guides" is where an unknown page id lands, so it comes first.
const PAGES = [
	{ id: "guides", text: "Guides", Page: Guides },
	{ id: "examples", text: "Examples", Page: Examples },
	{ id: "create", text: "Create", Page: Create },
	{ id: "check", text: "Check", Page: Check },
	{ id: "publish", text: "Publish", Page: Publish },
];
const known = (id) => PAGES.find((p) => p.id === id)?.id ?? null;

export default function App() {
	const api = useApi();
	useMemo(() => setBridge(api), [api]);
	const [route, go] = useRoute({});
	const current = known(route.page) ?? "guides";
	const { page: _page, ...params } = route;
	// The page a tab was left on, per placement. An embed is driven by its fence params and never reads or writes it.
	const placement = api.view?.placement ?? "tab";
	const stores = useMemo(() => Object.fromEntries(["shell", ...PAGES.map((p) => p.id)].map((id) => [id, pageStore(api, id)])), [api]);
	const shell = stores.shell;
	const [last, setLast, loaded] = useStored(shell, `last:${placement}`, null);
	useLayoutEffect(() => {
		if (loaded && !route.page && known(last)) go({ page: last }, { replace: true });
	}, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
	useLayoutEffect(() => { if (loaded && last !== current) setLast(current); }, [current, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

	// Each page keeps the params it was last shown with, so the nav returns to the same step or guide. A page is mounted on
	// its first visit and then kept (hidden), so a half-filled form survives a look at the guides.
	const seen = useRef({});
	seen.current[current] = params;
	const [visited, setVisited] = useState(() => new Set([current]));
	useLayoutEffect(() => { if (!visited.has(current)) setVisited(new Set([...visited, current])); }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

	const strip = useRef(null);
	useLayoutEffect(() => strip.current?.setValue(current), [current]);
	const nav = (el) => {
		const bar = toolbar(el, { sticky: true, label: "Pages" });
		strip.current = tabs(bar, {
			tabs: PAGES.map(({ id, text }) => ({ id, text })),
			value: current,
			onSelect: (id) => go({ page: id, ...(seen.current[id] ?? {}) }),
		});
		// A click on the open tab starts that page over (its first step, its default guide). Captured, so it sees the tab
		// as it was before the click.
		strip.current.el.addEventListener("click", (e) => {
			const b = e.target.closest("[data-tab]");
			if (b?.classList.contains("is-active")) go({ page: b.dataset.tab });
		}, true);
		return () => { strip.current = null; };
	};

	return (
		<div class="app ps-app">
			<Kit draw={nav} deps={[]} />
			{PAGES.filter((p) => visited.has(p.id) || p.id === current).map(({ id, Page }) => (
				<div class="ps-page" hidden={id !== current} key={id} data-page={id}>
					<Page
						api={api}
						active={id === current}
						params={id === current ? params : seen.current[id] ?? {}}
						go={(next, opts) => go({ page: id, ...next }, opts)}
						open={(page, next) => go({ page, ...next })}
						store={stores[id]}
					/>
				</div>
			))}
		</div>
	);
}
