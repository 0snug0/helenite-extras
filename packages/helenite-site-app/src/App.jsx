// The site: the pages in content/ (site.json and .mdx), drawn by src/site/ (the app-site renderer) with Helenite's
// parts and this site's own sections (src/extra/). The screen is the route ({ page, look }), so the tab's Back and
// Forward buttons walk the pages. `look=b` in the route is the comparison layout.
import * as data from "site:pages";
import { useEffect, useMemo } from "preact/hooks";
import { installTooltips, setBridge } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Site from "./site/Site.jsx";
import { extra } from "./extra/sections.jsx";
import { buildUrl } from "./extra/release.js";
import { SimContext } from "./sim/context.js";
import { SIM_KEYS } from "./sim/state.js";

// Under this width the bar's six tabs would cut the site's name, so they fold into the Pages menu.
const BAR = { narrow: 0, wide: 760 };

export default function App() {
	const api = useApi();
	setBridge(api); // menus, notices and icons the kit asks the host for
	const [route, go] = useRoute({});
	const [ref, format] = useFormat(BAR);
	// Look A is the default and has no key in the route; `look=b` shows B.
	const look = route.look === "b" ? "b" : "";
	// Only the site's own keys go on from page to page (on the web the route also holds the address's other parameters).
	const simKeys = route.page === "demo" ? SIM_KEYS.filter((k) => route[k]) : [];
	const simRoute = Object.fromEntries(simKeys.map((k) => [k, route[k]]));
	const own = useMemo(() => ({ ...(route.page ? { page: route.page } : {}), ...(route.at ? { at: route.at } : {}), ...(look ? { look } : {}), ...simRoute }), [route.page, route.at, look, JSON.stringify(simRoute)]); // eslint-disable-line react-hooks/exhaustive-deps
	// Another page leaves the simulator's keys behind.
	const goSite = (next, options) => go(next.page === "demo" ? next : Object.fromEntries(Object.entries(next).filter(([k]) => !SIM_KEYS.includes(k))), options);
	const sim = {
		route: simRoute,
		go: (next, options) => go({ page: "demo", ...(look ? { look } : {}), ...next }, options),
	};
	// Until there is a public build the bar's button is quiet: the demo is what there is to do.
	const released = !!buildUrl();
	const pages = useMemo(() => (released ? data : { ...data, site: { ...data.site, action: data.site.action && { ...data.site.action, quiet: true } } }), [released]);
	// Helenite's tooltip for every title and icon button. A Helenite frame has it already (this does nothing there);
	// the web export gets it here.
	useEffect(() => installTooltips(document), []);
	return (
		<div ref={ref}>
			<SimContext.Provider value={sim}>
				<Site api={api} data={pages} route={own} go={goSite} format={format} components={extra} look={look} />
			</SimContext.Provider>
		</div>
	);
}
