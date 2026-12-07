// The web shim: runs the app's own view.js on a plain web page, with an `api` backed by the browser instead of
// Helenite. The route follows the address bar (history), `openUrl` opens a link, `store` is localStorage, and there are
// no notes. scripts/build-web.mjs draws each page with it at build time; in the browser it mounts the app live over
// the drawn page. create-helenite copies it into app-docs and app-site projects; it is not part of the vault app.

/** A page's address under the site's root: "index" is "", "guides/start" is "guides/start/". */
export const pathOfPage = (page) => (page === "index" ? "" : `${page.replace(/\/index$/, "")}/`);

const CHECK = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

/**
 * The capability api a web page gives the app. `config` is `{ id, pages: [{ page }] }`; `base` the site root's path
 * ("/" or "/docs/"); `icons(names)` answers the kit's icon requests (Lucide shapes by name).
 */
export function webApi({ win = window, config, base = "/", icons = async () => ({}) }) {
	const doc = win.document;
	const pageOfPath = (pathname) => {
		const rel = decodeURI(pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\/+/, "")).replace(/index\.html$/, "");
		const found = config.pages.find((p) => pathOfPage(p.page) === rel || pathOfPage(p.page) === `${rel}/`);
		return found ? found.page : rel.replace(/\/+$/, "") || "index";
	};
	const routeOf = () => {
		const params = Object.fromEntries(new URLSearchParams(win.location.search));
		return { ...params, page: pageOfPath(win.location.pathname) };
	};
	const urlOf = (params) => {
		const { page, ...rest } = params ?? {};
		const query = new URLSearchParams(Object.entries(rest).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])).toString();
		return `${base}${pathOfPage(typeof page === "string" && page ? page : "index")}${query ? `?${query}` : ""}`;
	};
	const key = (k) => `helenite:${config.id}:${k}`;
	let menuOpen = null;
	return {
		view: {
			params: routeOf(),
			placement: "tab",
			page(params, { replace = false } = {}) {
				const url = urlOf(params);
				if (url === `${win.location.pathname}${win.location.search}` && !replace) return;
				win.history[replace ? "replaceState" : "pushState"](null, "", url);
			},
			onNavigate(cb) {
				const on = () => cb(routeOf());
				win.addEventListener("popstate", on);
				return () => win.removeEventListener("popstate", on);
			},
		},
		workspace: {
			openUrl: (url) => { win.open(url, "_blank", "noopener"); },
			openApp: () => {},
			openNote: () => {},
		},
		store: {
			get: async (k) => { const v = win.localStorage.getItem(key(k)); return v === null ? undefined : JSON.parse(v); },
			set: async (k, v) => { win.localStorage.setItem(key(k), JSON.stringify(v)); },
			delete: async (k) => { win.localStorage.removeItem(key(k)); },
			all: async () => Object.fromEntries(Object.keys(win.localStorage).filter((k) => k.startsWith(key(""))).map((k) => [k.slice(key("").length), JSON.parse(win.localStorage.getItem(k))])),
		},
		notes: { query: async () => [], update: async () => { throw new Error("There are no notes on the web."); } },
		vault: { read: async () => { throw new Error("There are no notes on the web."); }, list: async () => [] },
		ui: {
			icons,
			modal: async () => ({ action: null, values: {} }),
			copy: (text) => win.navigator.clipboard.writeText(text),
			notice(text) {
				const el = doc.createElement("div");
				el.className = "hel-web-notice";
				el.setAttribute("role", "status");
				el.textContent = text;
				doc.body.appendChild(el);
				win.setTimeout(() => el.remove(), 3000);
			},
			/** The kit's menus, drawn as Helenite's `.menu`: resolves with the chosen item's id, or null when dismissed. */
			menu(spec) {
				menuOpen?.(null);
				return new Promise((resolve) => {
					const menu = doc.createElement("div");
					menu.className = "menu";
					menu.setAttribute("role", "menu");
					const close = (id) => { menu.remove(); doc.removeEventListener("pointerdown", away, true); doc.removeEventListener("keydown", esc, true); menuOpen = null; resolve(id); };
					const away = (e) => { if (!menu.contains(e.target)) close(null); };
					const esc = (e) => { if (e.key === "Escape") close(null); };
					spec.items.forEach((item, i) => {
						if (item.separator) { menu.appendChild(Object.assign(doc.createElement("div"), { className: "menu-separator" })); return; }
						const row = doc.createElement("div");
						row.className = `menu-item${item.danger ? " is-warning" : ""}${item.disabled ? " is-disabled" : ""}`;
						row.setAttribute("role", item.checked === undefined ? "menuitem" : "menuitemcheckbox");
						if (item.checked !== undefined) row.setAttribute("aria-checked", String(item.checked));
						row.tabIndex = -1;
						const mark = doc.createElement("span");
						mark.className = "menu-item-icon";
						if (item.checked) mark.innerHTML = CHECK;
						const title = doc.createElement("span");
						title.className = "menu-item-title";
						title.textContent = item.label ?? "";
						row.append(mark, title);
						if (!item.disabled) row.addEventListener("click", () => close(item.id ?? String(i)));
						menu.appendChild(row);
					});
					doc.body.appendChild(menu);
					const at = spec.at ?? { x: 0, y: 0 };
					const width = Math.max(spec.width ?? 0, menu.offsetWidth);
					menu.style.minWidth = spec.width ? `${spec.width}px` : "";
					menu.style.left = `${Math.max(8, Math.min(at.x, win.innerWidth - width - 8))}px`;
					menu.style.top = `${at.y}px`;
					menu.querySelector(".menu-item")?.focus();
					doc.addEventListener("pointerdown", away, true);
					doc.addEventListener("keydown", esc, true);
					menuOpen = close;
				});
			},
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
	const { default: mount } = await import(new URL("view.js", import.meta.url).href);
	const api = webApi({ config, base, icons });
	root.replaceChildren();
	mount(root, api);
}

if (typeof document !== "undefined" && document.getElementById("helenite-web")) start().catch((e) => console.error(e));
