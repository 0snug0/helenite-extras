// The web shim: runs the app's own view.js on a plain web page, with an `api` backed by the browser instead of
// Helenite. The route follows the address bar (history), `openUrl` opens a link and `store` is localStorage. Notes are a
// read-only copy from `data.json` beside this file, when the page is published with one (a hosted vault app); without it
// there are no notes. scripts/build-web.mjs draws each page with it at build time; in the browser it mounts the app live over
// the drawn page. create-helenite copies it into app-docs and app-site projects; it is not part of the vault app.
//
// At a Helenite address the app runs in a sealed frame: an opaque origin, with no storage and no address of its own. The
// page around it keeps both, and the shim asks it by message (`framed` below). The messages are written down in Helenite's
// packages/relay-protocol/README.md, "The app's frame". Everywhere else the shim uses the browser itself. The app's
// database (`api.db`) and who is there (`api.visitor()`) come from that page too, and from nowhere else.

import { databaseOf, visitorOf } from "./db.js";
import { framed, placeOf } from "./frame.js";
import { followLinks, pathOfPage } from "./links.js";
import { menuOf } from "./menu.js";
import { modalOf } from "./modal.js";
import { notesApi } from "./notes.js";

/**
 * The capability api a web page gives the app. `config` is `{ id, pages: [{ page }], settings?, apps?, opens? }` (no pages for a
 * vault app, which names its own; `apps` maps a Helenite app's id to its address under the site's root, for `openApp`, and
 * `opens` lists the apps a vault app may open, its `uses.opens`); `base` the site root's path ("/" or "/docs/"); `icons(names)` answers the kit's icon
 * requests (Lucide shapes by name); `page` the page around a sealed frame (`framed`), when there is one.
 */
export function webApi({ win = window, config, base = "/", icons = async () => ({}), page: around = null }) {
	const doc = win.document;
	const place = placeOf(win, base, around);
	const { root } = place;
	// An address typed by hand may not decode ("%ZZ"); it is then taken as it is.
	const decoded = (s) => { try { return decodeURI(s); } catch { return s; } };
	const pageOfPath = (pathname) => {
		const rel = decoded(pathname.startsWith(root) ? pathname.slice(root.length) : pathname.replace(/^\/+/, "")).replace(/index\.html$/, "");
		const found = config.pages.find((p) => pathOfPage(p.page) === rel || pathOfPage(p.page) === `${rel}/`);
		return found ? found.page : rel.replace(/\/+$/, "") || (config.pages.length ? "index" : undefined);
	};
	const routeOf = () => {
		const { pathname, search, hash } = place.here();
		const params = Object.fromEntries(new URLSearchParams(search));
		const page = pageOfPath(pathname);
		// A section in the address ("/features/#run") is the route's `at`.
		const at = decoded((hash ?? "").slice(1));
		const route = at && !params.at ? { ...params, at } : params;
		return page ? { ...route, page } : route;
	};
	const given = (params) => Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]);
	const queryOf = (params) => {
		const query = new URLSearchParams(given(params)).toString();
		return query ? `?${query}` : "";
	};
	const urlOf = (params) => {
		const { page, ...rest } = params ?? {};
		return `${root}${pathOfPage(typeof page === "string" && page ? page : "index")}${queryOf(rest)}`;
	};
	/** The same route, whatever the order of its params: another app's link has the page in the query, not in the path. */
	const sameRoute = (a, b) => {
		const flat = (params) => JSON.stringify(given({ page: "index", ...params }).sort(([x], [y]) => (x < y ? -1 : 1)));
		return flat(a) === flat(b);
	};
	const key = (k) => `helenite:${config.id}:${k}`;
	const refused = (code, message) => Object.assign(new Error(message), { code });
	const unavailable = async () => { throw refused("unavailable", "This is not available on the web."); };
	return {
		...notesApi(win, base),
		settings: Object.freeze({ ...config.settings }),
		db: databaseOf(win, around),
		/** Who has the page open: `{ email, owner }`. */
		visitor: visitorOf(around),
		net: { fetch: unavailable },
		secrets: { status: async () => ({}), prompt: unavailable, import: unavailable },
		view: {
			params: routeOf(),
			/** The address of a route: only the web has one. */
			url: urlOf,
			placement: "tab",
			web: true,
			page(params, { replace = false } = {}) {
				const url = urlOf(params);
				const { pathname, search } = place.here();
				if (!replace && (url === `${pathname}${search}` || sameRoute(params, routeOf()))) return;
				place.go(url, replace);
			},
			onNavigate: (cb) => place.onMove(() => cb(routeOf())),
			onPlacement: () => () => {},
		},
		workspace: {
			openUrl: (url) => { if (around) around.send({ type: "open", url: String(url) }); else win.open(url, "_blank", "noopener"); },
			openApp: async (id, { params } = {}) => {
				if (config.opens && id !== config.id && !config.opens.includes(id)) throw refused("denied", `This app may open only itself and the apps in its uses.opens, not ${id}`);
				if (id === config.id) {
					const url = urlOf(params);
					if (around) around.send({ type: "load", path: url.slice(root.length) });
					else win.location.assign(url);
					return true;
				}
				// At a Helenite address the page around says which of the account's apps are online, each time it opens. Such an
				// app may be served from a computer, which reads its page from the query.
				const near = around?.apps?.[id];
				const to = typeof near === "string" ? near : config.apps?.[id];
				if (typeof to !== "string") throw refused("not-online", "It is not online at this address.");
				const { page, ...rest } = params ?? {};
				const path = to === near ? `${to}${queryOf(params)}` : `${to}${page ? pathOfPage(page) : ""}${queryOf(rest)}`;
				// The other app is this one's neighbour there, not a folder of it.
				if (around) around.send({ type: "app", path });
				else win.location.assign(`${base}${path}`);
				return true;
			},
			openNote: () => {},
		},
		store: around ? {
			get: (k) => around.call("store.get", String(k)),
			set: async (k, v) => { await around.call("store.set", String(k), v); },
			delete: async (k) => { await around.call("store.delete", String(k)); },
			all: () => around.call("store.all"),
		} : {
			get: async (k) => { const v = win.localStorage.getItem(key(k)); return v === null ? undefined : JSON.parse(v); },
			set: async (k, v) => { win.localStorage.setItem(key(k), JSON.stringify(v)); },
			delete: async (k) => { win.localStorage.removeItem(key(k)); },
			all: async () => Object.fromEntries(Object.keys(win.localStorage).filter((k) => k.startsWith(key(""))).map((k) => [k.slice(key("").length), JSON.parse(win.localStorage.getItem(k))])),
		},
		ui: {
			icons,
			modal: modalOf(win),
			copy: (text) => (around ? around.call("copy", String(text)) : win.navigator.clipboard.writeText(text)),
			notice(text) {
				const el = doc.createElement("div");
				el.className = "web-notice";
				el.setAttribute("role", "status");
				el.textContent = text;
				doc.body.appendChild(el);
				win.setTimeout(() => el.remove(), 3000);
			},
			menu: menuOf(win),
		},
	};
}

/** In the browser: reads the page's config, then mounts view.js live in place of the drawn page. */
async function start() {
	const data = document.getElementById("helenite-web");
	const root = document.getElementById("app");
	if (!data || !root) return;
	const config = JSON.parse(data.textContent);
	const base = new URL(".", import.meta.url).pathname;
	const shapes = config.icons ?? {};
	const icons = async (names) => Object.fromEntries(names.filter((n) => shapes[n]).map((n) => [n, shapes[n]]));
	const { default: mount } = await import(new URL(config.entry ?? "view.js", import.meta.url).href);
	const page = await framed(window, `${location.pathname.slice(base.length)}${location.search}${location.hash}`);
	const api = webApi({ config, base, icons, page });
	if (page) followLinks(window, base, config, page);
	root.replaceChildren();
	mount(root, api);
}

if (typeof document !== "undefined" && document.getElementById("helenite-web")) start().catch((e) => console.error(e));
