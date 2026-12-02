// The Design System app: two pages behind a tab strip, Components and Tokens. Where the app is lives in the route
// ({ page, section }), so the tab's Back and Forward buttons walk the pages and the components shown on them.
import * as kit from "@helenite/ui-kit";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { useApi, useRoute } from "./helenite/index.jsx";
import { Kit, useLatest } from "./Kit.jsx";
import { Components } from "./pages/Components.jsx";
import { Tokens } from "./pages/Tokens.jsx";

// "components" is where an unknown page id lands, so it comes first.
export const PAGES = [
	{ id: "components", text: "Components" },
	{ id: "tokens", text: "Tokens" },
];
const LAST = "shell:last";
const known = (id) => (PAGES.some((p) => p.id === id) ? id : null);

export default function App() {
	const api = useApi();
	// Before any part draws: overlays, notices and icons the kit does not carry go through the bridge.
	useMemo(() => kit.setBridge(api), [api]);
	const placement = api.view?.placement ?? "tab";
	// An embed is driven by its fence params and never reads or writes where a tab was left.
	const store = placement === "embed" ? null : api.store;
	const [route, go] = useRoute({ page: "", section: "" });
	const [ready, setReady] = useState(!store || Boolean(route.page || route.section));

	// Opened with no route: go back to where the tab was left, replacing the first history entry.
	useEffect(() => {
		if (ready) return;
		let on = true;
		Promise.resolve(store.get(LAST))
			.catch(() => null)
			.then((saved) => {
				if (!on) return;
				if (saved && typeof saved === "object" && known(saved.page)) go({ page: saved.page, section: saved.section ?? "" }, { replace: true });
				setReady(true);
			});
		return () => {
			on = false;
		};
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	const page = known(route.page) ?? "components";
	const section = route.section;
	useEffect(() => {
		if (ready && store) Promise.resolve(store.set(LAST, { page, section })).catch(() => {});
	}, [ready, store, page, section]);

	// A page is mounted on its first visit, then hidden and kept, so its state and its scroll survive switching tabs.
	const visited = useRef(new Set()).current;
	if (ready) visited.add(page);

	const latest = useLatest({ go, section });
	const tabs = useRef(null);
	useLayoutEffect(() => tabs.current?.setValue(page), [page]);

	return (
		<div class={`app ds-app${placement === "embed" ? " is-embed" : ""}`}>
			<Kit
				class="ds-tabs"
				deps={[]}
				draw={(el) => {
					tabs.current = kit.tabs(el, {
						tabs: PAGES,
						value: page,
						onSelect: (id) => latest.current.go({ page: id, section: latest.current.section }),
					});
					return () => {
						tabs.current = null;
					};
				}}
			/>
			{ready &&
				PAGES.filter((p) => visited.has(p.id) || p.id === page).map((p) => (
					<div key={p.id} class="ds-page" role="tabpanel" aria-label={p.text} hidden={p.id !== page}>
						{p.id === "components" ? (
							<Components section={section} pick={(id, replace) => go({ page: "components", section: id }, { replace })} />
						) : (
							<Tokens />
						)}
					</div>
				))}
		</div>
	);
}
