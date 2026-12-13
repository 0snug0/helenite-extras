// The website's `api`: the site app's web shim (history, clipboard, notices), with the route kept in the query string so
// a static host serves every screen from index.html, and `net.fetch` for the registry's files, read beside the page.
import { webApi } from "../../../helenite-site-app/src/web/web.js";
import { HUB } from "../data.js";

export function hubApi({ win = window, base = "/", icons } = {}) {
	const api = webApi({ win, config: { id: "community-hub", pages: [{ page: "index" }] }, base, icons });
	const routeOf = () => Object.fromEntries(new URLSearchParams(win.location.search));
	/** The registry's own addresses are this site's files, wherever it is served from. */
	const local = (url) => (url.startsWith(HUB) ? `${base}${url.slice(HUB.length)}` : url);
	return {
		...api,
		view: {
			params: routeOf(),
			placement: "tab",
			page(params, { replace = false } = {}) {
				const query = new URLSearchParams(params ?? {}).toString();
				const url = `${win.location.pathname}${query ? `?${query}` : ""}`;
				if (url === `${win.location.pathname}${win.location.search}` && !replace) return;
				win.history[replace ? "replaceState" : "pushState"](null, "", url);
			},
			onNavigate(cb) {
				const on = () => cb(routeOf());
				win.addEventListener("popstate", on);
				return () => win.removeEventListener("popstate", on);
			},
		},
		net: {
			asset: local,
			async fetch({ url }) {
				const res = await win.fetch(local(url), { cache: "no-cache" });
				const text = await res.text();
				return { status: res.status, headers: Object.fromEntries(res.headers), text, json: res.ok ? JSON.parse(text) : undefined };
			},
		},
	};
}

/** In the browser: mounts view.js, which is beside this file. */
async function start(root) {
	const shapes = JSON.parse(document.getElementById("hub-icons")?.textContent ?? "{}");
	const icons = async (names) => Object.fromEntries(names.filter((n) => shapes[n]).map((n) => [n, shapes[n]]));
	const { default: mount } = await import(new URL("view.js", import.meta.url).href);
	// The app keeps the list's scroll position itself.
	history.scrollRestoration = "manual";
	mount(root, hubApi({ base: new URL(".", import.meta.url).pathname, icons }));
}

const root = typeof document !== "undefined" ? document.getElementById("hub") : null;
if (root) start(root).catch((e) => console.error(e));
