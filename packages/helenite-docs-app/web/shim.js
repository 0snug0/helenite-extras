// A browser stand-in for the capability `api` an app gets inside Helenite (packages/apps-runtime/src/sandbox/api.js).
// An app is `mount(root, api)`, so it runs in a plain page when this supplies the subset it uses. It never imports an
// app: it is the part of the web target that can later serve any published Helenite app.
//
//   api.view.page / onNavigate   the route, kept in the URL hash (`#page=agents&feature=reusable`), Back and Forward
//                                are the browser's own
//   api.store                    localStorage, or memory where storage is blocked
//   api.workspace.openUrl        a new tab; openNote / openApp are vault-only and say so
//   api.ui.notice / icons        a toast; the few icon shapes the web shell needs

export const DEFAULT_ICONS = {
	"arrow-right": [["path", { d: "M5 12h14" }], ["path", { d: "m12 5 7 7-7 7" }]],
	"arrow-left": [["path", { d: "m12 19-7-7 7-7" }], ["path", { d: "M19 12H5" }]],
	sun: [["circle", { cx: "12", cy: "12", r: "4" }], ["path", { d: "M12 2v2" }], ["path", { d: "M12 20v2" }], ["path", { d: "m4.93 4.93 1.41 1.41" }], ["path", { d: "m17.66 17.66 1.41 1.41" }], ["path", { d: "M2 12h2" }], ["path", { d: "M20 12h2" }], ["path", { d: "m6.34 17.66-1.41 1.41" }], ["path", { d: "m19.07 4.93-1.41 1.41" }]],
	moon: [["path", { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" }]],
};

/** `#a=1&b=2` -> { a: "1", b: "2" }. */
export function parseHash(hash) {
	return Object.fromEntries(new URLSearchParams(String(hash).replace(/^#\/?/, "")));
}
/** { a: "1" } -> `#a=1`; no params -> "" (the page's own address). */
export function formatHash(params) {
	const text = new URLSearchParams(params).toString();
	return text ? `#${text}` : "";
}

function createStore(storage, prefix) {
	const memory = new Map();
	const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
	return {
		get: async (key) => {
			const raw = safe(() => storage?.getItem(prefix + key), null) ?? memory.get(key);
			if (raw === null || raw === undefined) return undefined;
			return safe(() => JSON.parse(raw), undefined);
		},
		set: async (key, value) => {
			const raw = JSON.stringify(value);
			memory.set(key, raw);
			safe(() => storage?.setItem(prefix + key, raw));
		},
	};
}

/**
 * The api for one page. `win` is the window (a test passes happy-dom's), `notice(text)` shows a message (the web shell
 * draws it as a toast), `appId` prefixes the store's keys.
 */
export function createWebApi({ win = window, appId = "app", notice = () => {}, icons = DEFAULT_ICONS } = {}) {
	const here = () => parseHash(win.location.hash);
	const listeners = new Set();
	const onPop = () => listeners.forEach((fn) => fn(here()));
	win.addEventListener("popstate", onPop);
	win.addEventListener("hashchange", onPop);
	let storage = null;
	try { storage = win.localStorage; } catch { /* blocked: memory only */ }
	const vaultOnly = (what) => () => { notice(`${what} is part of Helenite. Open Helenite to use it.`); return false; };

	const api = {
		view: {
			params: here(),
			placement: "tab",
			// The route changed in the app. The address bar follows; reporting the screen it is already on adds no entry.
			page(params, { replace = false } = {}) {
				const hash = formatHash(params);
				if (hash === win.location.hash || (!hash && !win.location.hash)) return;
				const url = win.location.pathname + win.location.search + hash;
				win.history[replace ? "replaceState" : "pushState"](null, "", url);
			},
			onNavigate(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
			onPlacement: () => () => {},
		},
		store: createStore(storage, `${appId}:`),
		workspace: {
			openUrl: (url) => { win.open(url, "_blank", "noopener,noreferrer"); },
			openNote: vaultOnly("Opening a note"),
			openApp: vaultOnly("Opening another app"),
		},
		ui: {
			notice: (text) => notice(String(text)),
			icons: async (names) => Object.fromEntries(names.filter((n) => icons[n]).map((n) => [n, icons[n]])),
		},
	};
	api.dispose = () => { win.removeEventListener("popstate", onPop); win.removeEventListener("hashchange", onPop); listeners.clear(); };
	return api;
}
