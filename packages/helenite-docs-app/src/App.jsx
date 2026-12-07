// Helenite Docs: the pages in extras/docs/site (Mintlify's docs.json and .mdx), drawn by the app-docs renderer of
// create-helenite with Helenite's parts. The screen is the route ({ page: "<docs.json path>" }), so the tab's Back and
// Forward buttons walk the pages, and a note can embed one (```helenite-app helenite-docs page=agents/reusable```).
// Old embeds (page=agents feature=reusable) still open the same page.
import * as site from "docs:site";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Docs from "../../create-helenite/templates/app-docs/src/docs/Docs.jsx";

export default function App() {
	const api = useApi();
	const [route, go] = useRoute({});
	const [ref, format] = useFormat();
	return (
		<div ref={ref}>
			<Docs api={api} site={site} route={route} go={go} format={format} />
		</div>
	);
}
