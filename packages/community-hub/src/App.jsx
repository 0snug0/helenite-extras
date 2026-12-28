// Community Hub: the registry's list, and a screen per entry. The screen is the route (`page=entry&id=…`), so the tab's
// Back and Forward walk them and a note or the website can link to one. The list stays mounted while an entry shows, so
// its filters, sort, text and where it was scrolled to are there on the way back.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { setBridge } from "@helenite/ui-kit";
import { load } from "./data.js";
import { useApi, useRoute } from "./helenite/index.jsx";
import Browse from "./Browse.jsx";
import Entry from "./Entry.jsx";

export default function App() {
	const api = useApi();
	useMemo(() => setBridge(api), [api]);
	const [route, go] = useRoute({});
	const id = route.page === "entry" ? route.id ?? "" : null;

	const [data, setData] = useState({ status: "loading" });
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let on = true;
		setData({ status: "loading" });
		load(api).then(
			(entries) => on && setData({ status: "ready", entries }),
			(error) => { console.error(error); if (on) setData({ status: "error" }); },
		);
		return () => { on = false; };
	}, [api, attempt]);
	const retry = useCallback(() => setAttempt((n) => n + 1), []);

	const [filters, setFilters] = useState({ q: "", kind: "all", category: "", badge: "", sort: "new", cleared: 0 });
	const change = useCallback((patch) => setFilters((f) => ({ ...f, ...patch })), []);

	const root = useRef(null);
	const scrolled = useRef(0);
	const onList = useRef(id === null);
	onList.current = id === null;
	const scroller = () => root.current.ownerDocument.scrollingElement ?? root.current;
	useEffect(() => {
		const doc = root.current.ownerDocument;
		const save = () => { if (onList.current) scrolled.current = scroller().scrollTop; };
		doc.addEventListener("scroll", save, { passive: true });
		return () => doc.removeEventListener("scroll", save);
	}, []);
	useLayoutEffect(() => { scroller().scrollTop = id === null ? scrolled.current : 0; }, [id]);
	// Read at the click too: a scroll event may not have arrived yet.
	const open = useCallback((entry) => { scrolled.current = scroller().scrollTop; go({ page: "entry", id: entry }); }, [go]);

	return (
		<div class="app ch-app" ref={root}>
			<div class="ch-list" hidden={id !== null}>
				<Browse data={data} value={filters} change={change} retry={retry} open={open} />
			</div>
			{id !== null && <Entry data={data} id={id} api={api} retry={retry} />}
		</div>
	);
}
