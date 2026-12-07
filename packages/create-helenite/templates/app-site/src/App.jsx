// The site: the pages in content/ (site.json and .mdx), drawn by src/site/ with Helenite's parts. The screen is the
// route ({ page }), so the tab's Back and Forward buttons walk the pages.
import * as data from "site:pages";
import { setBridge } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Site from "./site/Site.jsx";

export default function App() {
	const api = useApi();
	setBridge(api); // menus, notices and icons the kit asks the host for
	const [route, go] = useRoute({});
	const [ref, format] = useFormat();
	return (
		<div ref={ref}>
			<Site api={api} data={data} route={route} go={go} format={format} />
		</div>
	);
}
