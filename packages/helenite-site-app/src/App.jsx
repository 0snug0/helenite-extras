// The site: the pages in content/ (site.json and .mdx), drawn by src/site/ (the app-site renderer) with Helenite's
// parts and this site's own sections (src/extra/). The screen is the route ({ page, look, area }), so the tab's Back and
// Forward buttons walk the pages. On the Changelog `area` is the chosen area. `look=b` is the comparison layout: the bar's "Compare layout" button switches it.
import * as data from "site:pages";
import { useEffect, useMemo } from "preact/hooks";
import { installTooltips, setBridge } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Site from "./site/Site.jsx";
import { extra } from "./extra/sections.jsx";
import { ChangelogContext } from "./extra/Changelog.jsx";
import { AREAS } from "./extra/areas.js";
import { SimContext } from "./sim/context.js";
import { SIM_KEYS } from "./sim/state.js";

// Under this width the bar's six tabs would cut the site's name, so they fold into the Pages menu.
const BAR = { narrow: 0, wide: 760 };

export default function App() {
	const api = useApi();
	setBridge(api); // menus, notices and icons the kit asks the host for
	const [route, go] = useRoute({});
	const [ref, format] = useFormat(BAR);
	const look = route.look === "b" ? "b" : "";
	// Only the site's own keys go on from page to page (on the web the route also holds the address's other parameters).
	const simKeys = route.page === "demo" ? SIM_KEYS.filter((k) => route[k]) : [];
	const simRoute = Object.fromEntries(simKeys.map((k) => [k, route[k]]));
	const area = route.page === "changelog" && AREAS.some((a) => a.toLowerCase() === route.area) ? route.area : "";
	const at = useMemo(() => ({ ...(route.page ? { page: route.page } : {}), ...(area ? { area } : {}) }), [route.page, area]);
	const own = useMemo(() => ({ ...at, ...(look ? { look } : {}), ...simRoute }), [at, look, JSON.stringify(simRoute)]); // eslint-disable-line react-hooks/exhaustive-deps
	// Another page leaves the simulator's keys and the changelog's area behind.
	const keeps = (next, k) => (k === "area" ? next.page === "changelog" : next.page === "demo" || !SIM_KEYS.includes(k));
	const goSite = (next, options) => go(Object.fromEntries(Object.entries(next).filter(([k]) => keeps(next, k))), options);
	const log = {
		area,
		setArea: (next) => go({ page: "changelog", ...(next ? { area: next } : {}), ...(look ? { look } : {}) }),
		openDocs: (page, heading) => api.workspace?.openApp?.("helenite-docs", { params: { page, ...(heading ? { at: heading } : {}) } }),
	};
	const sim = {
		route: simRoute,
		go: (next, options) => go({ page: "demo", ...(look ? { look } : {}), ...next }, options),
	};
	// Look A is the default and has no key in the route; B adds `look=b`. A step of its own, so Back returns to A.
	const tools = useMemo(() => [{
		icon: "columns-2", label: "Compare layout", pressed: look === "b",
		onClick: () => go(look ? at : { ...at, look: "b" }),
	}], [look, at]); // eslint-disable-line react-hooks/exhaustive-deps
	// Helenite's tooltip for every title and icon button. A Helenite frame has it already (this does nothing there);
	// the web export gets it here.
	useEffect(() => installTooltips(document), []);
	return (
		<div ref={ref}>
			<SimContext.Provider value={sim}>
				<ChangelogContext.Provider value={log}>
					<Site api={api} data={data} route={own} go={goSite} format={format} components={extra} tools={tools} look={look} />
				</ChangelogContext.Provider>
			</SimContext.Provider>
		</div>
	);
}
