// Helenite Docs: the pages in extras/docs/site (Mintlify's docs.json and .mdx), drawn by the app-docs renderer of
// create-helenite with Helenite's parts. The screen is the route ({ page: "<docs.json path>" }), so the tab's Back and
// Forward buttons walk the pages, and a note can embed one (```helenite-app helenite-docs page=agents/reusable```).
// Old embeds (page=agents feature=reusable) still open the same page.
import * as site from "docs:site";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Docs from "../../create-helenite/templates/app-docs/src/docs/Docs.jsx";

const FORMATS = { narrow: 0, medium: 480, wide: 760, xwide: 1040 };

export default function App() {
	const api = useApi();
	const [route, go] = useRoute({});
	// The default formats, and "xwide" from 1040px: room for "On this page" in a column of its own.
	const [ref, format] = useFormat(FORMATS);
	return (
		<div ref={ref}>
			<Docs api={api} site={site} route={route} go={go} format={format} />
		</div>
	);
}
