// The docs app: the pages in content/ (Mintlify's docs.json and .mdx), drawn by src/docs/ with Helenite's parts.
// The screen is the route ({ page }), so the tab's Back and Forward buttons walk the pages.
import * as site from "docs:site";
import { setBridge } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Docs from "./docs/Docs.jsx";

export default function App() {
	const api = useApi();
	setBridge(api); // Copy on code blocks, notices, and icons the kit asks the host for
	const [route, go] = useRoute({});
	const [ref, format] = useFormat();
	return (
		<div ref={ref}>
			<Docs api={api} site={site} route={route} go={go} format={format} />
		</div>
	);
}
