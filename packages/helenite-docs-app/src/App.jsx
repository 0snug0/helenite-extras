// Helenite Docs: the pages in extras/docs/site (Mintlify's docs.json and .mdx), drawn by the app-docs renderer of
// create-helenite with Helenite's parts, plus the product demos (`<Demo name>`, from @helenite/demos). The screen is
// the route ({ page: "<docs.json path>", at: "<heading id>", q: "<search>", layout }), so the tab's Back and Forward
// buttons walk the pages, heading jumps and searches, and a note can embed one (```helenite-app helenite-docs page=agents/reusable```).
// Old embeds (page=agents feature=reusable) still open the same page. `layout=b` is the comparison layout (everything
// in one sidebar, no tabs): the "Compare layout" button switches it, and it stays from page to page. "New in the docs"
// (`news`) is turned on here only; its list is the route's `new`.
import * as site from "docs:site";
import { useEffect, useMemo } from "preact/hooks";
import { Demo as ProductDemo } from "@helenite/demos";
import { installTooltips, setBridge } from "@helenite/ui-kit";
import { useApi, useFormat, useRoute } from "./helenite/index.jsx";
import Docs, { FORMATS } from "../../create-helenite/templates/app-docs/src/docs/Docs.jsx";

/** `<Demo name>`: one product demo (`write`, `agent`, `queue` or `build`), playing in a loop. */
function Demo({ name }) {
	return <div class="hdocs-demo"><ProductDemo name={name} /></div>;
}
const extra = { Demo };

/** The keys of the route that are the docs' own (on the web the route also holds the address's other parameters). */
const OWN = ["page", "at", "q", "feature", "new"];

export default function App() {
	const api = useApi();
	setBridge(api); // Copy on code blocks, notices, and icons the kit asks the host for
	const [route, go] = useRoute({});
	const [ref, format] = useFormat(FORMATS);
	const layout = route.layout === "b" ? "b" : "";
	const own = useMemo(() => ({ ...Object.fromEntries(OWN.filter((k) => route[k]).map((k) => [k, route[k]])), ...(layout ? { layout } : {}) }), [route.page, route.at, route.q, route.feature, route.new, layout]); // eslint-disable-line react-hooks/exhaustive-deps
	// Layout A is the default and has no key in the route; B adds `layout=b`. A step of its own, so Back returns to A.
	const tools = useMemo(() => [{
		icon: "columns-2", label: "Compare layout", pressed: layout === "b",
		onClick: () => { const { layout: _was, ...rest } = own; go(layout ? rest : { ...rest, layout: "b" }); },
	}], [own]); // eslint-disable-line react-hooks/exhaustive-deps
	// Helenite's tooltip for every title and icon button. A Helenite frame has it already (this does nothing there);
	// the web export gets it here.
	useEffect(() => installTooltips(document), []);
	return (
		<div ref={ref}>
			<Docs api={api} site={site} route={own} go={go} format={format} components={extra} layout={layout} tools={tools} news />
		</div>
	);
}
