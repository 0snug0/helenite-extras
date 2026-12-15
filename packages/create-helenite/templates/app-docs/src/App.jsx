// The docs app: the pages in content/ (Mintlify's docs.json and .mdx), drawn by src/docs/ with Helenite's parts.
// The screen is the route ({ page }), so the tab's Back and Forward buttons walk the pages.
import * as site from "docs:site";
import { useEffect } from "preact/hooks";
import { installTooltips, setBridge } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Docs from "./docs/Docs.jsx";

const FORMATS = { narrow: 0, medium: 480, wide: 760, xwide: 1040 };

export default function App() {
	const api = useApi();
	setBridge(api); // Copy on code blocks, notices, and icons the kit asks the host for
	const [route, go] = useRoute({});
	// The default formats, and "xwide" from 1040px: room for "On this page" in a column of its own.
	const [ref, format] = useFormat(FORMATS);
	// Helenite's tooltip for every title and icon button. A Helenite frame has it already (this does nothing there);
	// the web export gets it here.
	useEffect(() => installTooltips(document), []);
	return (
		<div ref={ref}>
			<Docs api={api} site={site} route={route} go={go} format={format} />
		</div>
	);
}
