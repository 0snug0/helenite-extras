// The web shim: runs the app's own view.js on a plain web page, with an `api` backed by the browser instead of
// Helenite. The route follows the address bar (history), `openUrl` opens a link and `store` is localStorage. Notes are a
// read-only copy from `data.json` beside this file, when the page is published with one (a hosted vault app); without it
// there are no notes. scripts/build-web.mjs draws each page with it at build time; in the browser it mounts the app live over
// the drawn page. create-helenite copies it into app-docs and app-site projects; it is not part of the vault app.
//
// At a Helenite address the app runs in a sealed frame: an opaque origin, with no storage and no address of its own. The
// page around it keeps both, and the shim asks it by message (`framed` below). The messages are written down in Helenite's
// packages/relay-protocol/README.md, "The app's frame". Everywhere else the shim uses the browser itself.

/** A page's address under the site's root: "index" is "", "guides/start" is "guides/start/". */
export const pathOfPage = (page) => (page === "index" ? "" : `${page.replace(/\/index$/, "")}/`);

const CHECK = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="svg-icon" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

/** A glob over vault paths as the desktop reads one (`**`, `*`, `?`, `{a,b}`, `[abc]`). */
function globToRegExp(glob) {
	let out = "";
	let braces = 0;
	for (let i = 0; i < glob.length; i++) {
		const c = glob[i];
		if (c === "*" && glob[i + 1] === "*" && (i === 0 || glob[i - 1] === "/") && (i + 2 === glob.length || glob[i + 2] === "/")) {
			if (i + 2 === glob.length) { out += ".*"; i += 1; } else { out += "(?:[^/]*/)*"; i += 2; }
		} else if (c === "*") out += "[^/]*";
		else if (c === "?") out += "[^/]";
		else if (c === "{") { braces++; out += "(?:"; }
		else if (c === "}" && braces) { braces--; out += ")"; }
		else if (c === "," && braces) out += "|";
		else if (c === "[" && glob.indexOf("]", i + 2) > i) { const end = glob.indexOf("]", i + 2); out += `[${glob.slice(i + 1, end).replace(/^!/, "^").replace(/\\/g, "\\\\")}]`; i = end; }
		else out += c.replace(/[.+^$()|[\]{}\\]/, "\\$&");
	}
	return new RegExp(`^${out}$`);
}

/** A vault path as the desktop reads it: `./`, `a/../b` and backslashes resolved. */
function normalize(path) {
	const out = [];
	for (const part of String(path).replace(/\\/g, "/").split("/")) {
		if (part === "..") out.pop();
		else if (part && part !== ".") out.push(part);
	}
	return out.join("/");
}

/** The note copy in `data.json`, or null when the page has none (a missing file, or a server's fallback page). */
async function noteCopy(win, url) {
	try {
		const res = await win.fetch(url);
		const data = res.ok ? await res.json() : null;
		return data && Array.isArray(data.notes) ? new Map(data.notes.map((n) => [n.path, n])) : null;
	} catch {
		return null;
	}
}

/** `api.vault` and `api.notes` over the note copy: reads answer from it, writes are refused. */
function notesApi(win, base) {
	let loading = null;
	const notes = () => (loading ??= noteCopy(win, `${base}data.json`));
	const refuse = async () => {
		const readOnly = await notes();
		throw Object.assign(new Error(readOnly ? "This copy of the notes is read-only." : "There are no notes on the web."), { code: "denied" });
	};
	const sorted = async () => [...((await notes())?.values() ?? [])].sort((a, b) => (a.path < b.path ? -1 : 1));
	return {
		vault: {
			async read(path, opts) {
				const all = await notes();
				if (!all) throw new Error("There are no notes on the web.");
				const note = all.get(normalize(path));
				if (opts?.version === true) return note ? { text: note.text, version: note.version } : { text: null, version: null };
				if (!note) throw Object.assign(new Error(`${path} is not in this published copy.`), { code: "denied" });
				return note.text;
			},
			async list(glob) {
				const re = globToRegExp(String(glob));
				return (await sorted()).map((n) => n.path).filter((p) => re.test(p));
			},
			// The copy holds note text only, so there are no bytes to give.
			readBytes: async () => { throw Object.assign(new Error("Files are not in this published copy."), { code: "unavailable" }); },
			write: refuse,
			writeBytes: refuse,
		},
		notes: {
			async query({ from, where } = {}) {
				const re = globToRegExp(from ?? "**/*.md");
				return (await sorted())
					.filter((n) => n.path.endsWith(".md") && re.test(n.path) && Object.entries(where ?? {}).every(([k, v]) => n.frontmatter?.[k] === v))
					.map((n) => ({ path: n.path, basename: n.path.split("/").pop().replace(/\.md$/, ""), frontmatter: structuredClone(n.frontmatter ?? {}), mtime: n.mtime }));
			},
			update: refuse,
		},
	};
}

/** How long a sealed frame waits for the page around it before it runs without one. */
const FRAME_WAIT_MS = 4000;

/**
 * The page around a sealed frame, or null when there is none: the window is not framed, has an origin of its own (a site
 * someone embeds), or nobody answers. `doc` is this document's path under the app's root; the answer carries the app's
 * public address (`base`) and the path in the address bar (`path`, with query and hash).
 */
export function framed(win, doc, { wait = FRAME_WAIT_MS } = {}) {
	if (win.parent === win || win.origin !== "null") return Promise.resolve(null);
	const calls = new Map();
	const moved = new Set();
	let next = 1;
	const send = (message) => win.parent.postMessage({ helenite: 1, ...message }, "*");
	const page = {
		base: "",
		/** The path in the address bar now, under the app's root. */
		path: "",
		/** `route` (the app moved), `load` (open another path of the app afresh), `app` and `open`. */
		send,
		route(path, replace) { page.path = path; send({ type: "route", path, replace }); },
		/** A call the page answers: `store.get`, `copy`. */
		call: (method, ...args) => new Promise((ok, fail) => { calls.set(next, { ok, fail }); send({ type: "call", id: next++, method, args }); }),
		onMove(cb) { moved.add(cb); return () => moved.delete(cb); },
	};
	return new Promise((resolve) => {
		const timer = win.setTimeout(() => resolve(null), wait);
		win.addEventListener("message", (e) => {
			const m = e.data;
			if (e.source !== win.parent || m?.helenite !== 1) return;
			if (m.type === "init") {
				win.clearTimeout(timer);
				resolve(Object.assign(page, { base: m.base, path: m.path }));
			} else if (m.type === "result") {
				const call = calls.get(m.id);
				calls.delete(m.id);
				if (m.ok) call?.ok(m.value);
				else call?.fail(Object.assign(new Error(m.error?.message ?? "This did not work."), { code: m.error?.code ?? "unavailable" }));
			} else if (m.type === "navigate") {
				page.path = m.path;
				for (const cb of moved) cb();
			}
		});
		send({ type: "hello", path: doc, title: win.document.title });
	});
}

/** Where the app is and how it moves: the browser's address bar, or the page around a sealed frame. */
function placeOf(win, base, page) {
	if (!page) {
		return {
			root: base,
			here: () => win.location,
			go: (url, replace) => win.history[replace ? "replaceState" : "pushState"](null, "", url),
			onMove(cb) { win.addEventListener("popstate", cb); return () => win.removeEventListener("popstate", cb); },
		};
	}
	const root = new URL(page.base).pathname;
	return {
		root,
		here: () => new URL(page.path, page.base),
		go(url, replace) {
			const to = new URL(url, page.base);
			page.route(`${to.pathname.slice(root.length)}${to.search}${to.hash}`, replace);
		},
		onMove: page.onMove,
	};
}

/**
 * The capability api a web page gives the app. `config` is `{ id, pages: [{ page }], settings?, apps? }` (no pages for a
 * vault app, which names its own; `apps` maps a Helenite app's id to its address under the site's root, for `openApp`); `base` the site root's path ("/" or "/docs/"); `icons(names)` answers the kit's icon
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
	const urlOf = (params) => {
		const { page, ...rest } = params ?? {};
		const query = new URLSearchParams(Object.entries(rest).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])).toString();
		return `${root}${pathOfPage(typeof page === "string" && page ? page : "index")}${query ? `?${query}` : ""}`;
	};
	const key = (k) => `helenite:${config.id}:${k}`;
	let menuOpen = null;
	const unavailable = async () => { throw Object.assign(new Error("This is not available on the web."), { code: "unavailable" }); };
	return {
		...notesApi(win, base),
		settings: Object.freeze({ ...config.settings }),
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
				if (url === `${pathname}${search}` && !replace) return;
				place.go(url, replace);
			},
			onNavigate: (cb) => place.onMove(() => cb(routeOf())),
			onPlacement: () => () => {},
		},
		workspace: {
			openUrl: (url) => { if (around) around.send({ type: "open", url: String(url) }); else win.open(url, "_blank", "noopener"); },
			openApp: (id, { params } = {}) => {
				const to = config.apps?.[id];
				if (typeof to !== "string") return;
				const { page, ...rest } = params ?? {};
				const query = new URLSearchParams(rest).toString();
				const path = `${to}${page ? pathOfPage(page) : ""}${query ? `?${query}` : ""}`;
				// At a Helenite address the other app is this one's neighbour, not a folder of it.
				if (around) around.send({ type: "app", path });
				else win.location.assign(`${base}${path}`);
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
			modal: async () => ({ action: null, values: {} }),
			copy: (text) => (around ? around.call("copy", String(text)) : win.navigator.clipboard.writeText(text)),
			notice(text) {
				const el = doc.createElement("div");
				el.className = "web-notice";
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

/**
 * Plain links in a sealed frame. The frame cannot open a tab or move the address bar, so the page around it does: a link
 * to this app opens there, any other in a new tab. Links the app handles itself (`preventDefault`) are left to it.
 */
export function followLinks(win, base, config, page) {
	const doc = win.document;
	const follow = (e) => {
		const a = e.target?.closest?.("a[href]");
		if (!a || e.defaultPrevented || (e.type === "auxclick" && e.button !== 1)) return;
		const href = a.getAttribute("href");
		const url = new URL(href, win.location.href);
		if (href.startsWith("#")) {
			// Its own section: scroll there, and keep it in the address.
			const to = doc.getElementById(decodeURIComponent(href.slice(1)));
			if (!to) return;
			e.preventDefault();
			to.scrollIntoView();
			page.route(`${page.path.split("#")[0]}${href}`, true);
			return;
		}
		e.preventDefault();
		const newTab = e.type === "auxclick" || e.metaKey || e.ctrlKey || e.shiftKey || (a.target && a.target !== "_self");
		const rest = `${url.search}${url.hash}`;
		const own = config.pages.some((p) => `/${pathOfPage(p.page)}` === (url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`));
		let path = null;
		if (url.host === win.location.host && url.pathname.startsWith(base)) path = `${url.pathname.slice(base.length)}${rest}`;
		else if (href.startsWith("/") && !href.startsWith("//") && own) path = `${url.pathname.slice(1)}${rest}`;
		if (path === null) page.send({ type: "open", url: url.href });
		else if (newTab) page.send({ type: "open", url: new URL(path, page.base).href });
		else page.send({ type: "load", path });
	};
	doc.addEventListener("click", follow);
	doc.addEventListener("auxclick", follow);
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
