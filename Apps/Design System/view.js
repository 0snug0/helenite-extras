// Design System: two pages behind ui.tabs. Everything on screen is a @helenite/ui-kit part; the app has no CSS of its own.
import * as kit from "./vendor/ui-kit.js";
import components from "./pages/components/index.js";
import tokens from "./pages/tokens/index.js";

// "components" is where an unknown page id lands, so it comes first.
const PAGES = { components: ["Components", components], tokens: ["Tokens", tokens] };
const known = (id) => (Object.prototype.hasOwnProperty.call(PAGES, id) ? id : null);

export default async function mount(root, api) {
	kit.setBridge(api);
	const params = api.view?.params ?? {};
	const placement = api.view?.placement ?? "tab";
	// An embed is driven by its fence params and never reads or writes what a tab was left on.
	const store = placement === "embed" ? null : api.store;
	const lastKey = `shell:last:${placement}`;
	let saved = null;
	try {
		saved = await store?.get(lastKey);
	} catch {}

	const shell = root.createDiv();
	const first = known(params.page) ?? known(saved) ?? "components";
	const tabs = kit.tabs(shell, {
		tabs: Object.entries(PAGES).map(([id, [text]]) => ({ id, text })),
		value: first,
		onSelect: (id) => show(id),
	});
	// A page is mounted on its first visit, then hidden and kept, so its state survives switching tabs.
	const panes = {};
	let current = first;
	// The tab's Back and Forward buttons walk the screens the app reports: a page, and on Components the component. The
	// screen shown on load replaces the tab's entry. An embed has no history of its own.
	let section = null;
	let switching = false;
	let reported = false;
	function report() {
		if (placement === "embed" || (current === "components" && !section)) return; // the page says when it draws one
		try {
			api.view?.page?.(current === "components" ? { page: current, section } : { page: current }, { replace: !reported });
			reported = true;
		} catch {} // an older host
	}
	const onSection = (id) => {
		section = id;
		if (!switching) report();
	};
	function show(id, p = {}) {
		switching = true;
		current = known(id) ?? "components";
		tabs.setValue(current);
		for (const [k, pane] of Object.entries(panes)) pane.el.hidden = k !== current;
		if (panes[current]?.page) panes[current].page.navigate?.(p);
		else load(current, p);
		switching = false;
		report();
		Promise.resolve(store?.set(lastKey, current)).catch(() => {});
	}
	function load(id, p) {
		const el = panes[id]?.el ?? shell.createDiv();
		el.empty();
		el.hidden = id !== current;
		panes[id] = { el, page: null };
		try {
			panes[id].page = PAGES[id][1](el, { api, store, params: p, onSection });
		} catch (e) {
			el.empty();
			kit.errorState(el, `Could not load ${PAGES[id][0]}: ${e?.message ?? e}`, () => load(id, p));
		}
	}
	const off = api.view?.onNavigate?.((p) => show(p?.page ?? current, p ?? {}));
	show(first, params);

	return () => {
		off?.();
		for (const pane of Object.values(panes)) pane.page?.destroy?.();
		shell.remove();
	};
}
