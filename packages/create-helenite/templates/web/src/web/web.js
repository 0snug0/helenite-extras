// The web shim: runs the app's own view.js on a plain web page, with an `api` backed by the browser instead of
// Helenite. The route follows the address bar (history), `openUrl` opens a link and `store` is localStorage. Notes are a
// read-only copy from `data.json` beside this file, when the page is published with one (a hosted vault app); without it
// there are no notes. scripts/build-web.mjs draws each page with it at build time; in the browser it mounts the app live over
// the drawn page. create-helenite copies it into app-docs and app-site projects; it is not part of the vault app.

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

/**
 * The capability api a web page gives the app. `config` is `{ id, pages: [{ page }], settings?, apps? }` (no pages for a
 * vault app, which names its own; `apps` maps a Helenite app's id to its address under the site's root, for `openApp`); `base` the site root's path ("/" or "/docs/"); `icons(names)` answers the kit's icon
 * requests (Lucide shapes by name).
 */
export function webApi({ win = window, config, base = "/", icons = async () => ({}) }) {
	const doc = win.document;
	// An address typed by hand may not decode ("%ZZ"); it is then taken as it is.
	const decoded = (s) => { try { return decodeURI(s); } catch { return s; } };
	const pageOfPath = (pathname) => {
		const rel = decoded(pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\/+/, "")).replace(/index\.html$/, "");
		const found = config.pages.find((p) => pathOfPage(p.page) === rel || pathOfPage(p.page) === `${rel}/`);
		return found ? found.page : rel.replace(/\/+$/, "") || (config.pages.length ? "index" : undefined);
	};
	const routeOf = () => {
		const params = Object.fromEntries(new URLSearchParams(win.location.search));
		const page = pageOfPath(win.location.pathname);
		// A section in the address ("/features/#run") is the route's `at`.
		const at = decoded((win.location.hash ?? "").slice(1));
		const route = at && !params.at ? { ...params, at } : params;
		return page ? { ...route, page } : route;
	};
	const urlOf = (params) => {
		const { page, ...rest } = params ?? {};
		const query = new URLSearchParams(Object.entries(rest).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])).toString();
		return `${base}${pathOfPage(typeof page === "string" && page ? page : "index")}${query ? `?${query}` : ""}`;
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
				if (url === `${win.location.pathname}${win.location.search}` && !replace) return;
				win.history[replace ? "replaceState" : "pushState"](null, "", url);
			},
			onNavigate(cb) {
				const on = () => cb(routeOf());
				win.addEventListener("popstate", on);
				return () => win.removeEventListener("popstate", on);
			},
			onPlacement: () => () => {},
		},
		workspace: {
			openUrl: (url) => { win.open(url, "_blank", "noopener"); },
			openApp: (id, { params } = {}) => {
				const to = config.apps?.[id];
				if (typeof to !== "string") return;
				const { page, ...rest } = params ?? {};
				const query = new URLSearchParams(rest).toString();
				win.location.assign(`${base}${to}${page ? pathOfPage(page) : ""}${query ? `?${query}` : ""}`);
			},
			openNote: () => {},
		},
		store: {
			get: async (k) => { const v = win.localStorage.getItem(key(k)); return v === null ? undefined : JSON.parse(v); },
			set: async (k, v) => { win.localStorage.setItem(key(k), JSON.stringify(v)); },
			delete: async (k) => { win.localStorage.removeItem(key(k)); },
			all: async () => Object.fromEntries(Object.keys(win.localStorage).filter((k) => k.startsWith(key(""))).map((k) => [k.slice(key("").length), JSON.parse(win.localStorage.getItem(k))])),
		},
		ui: {
			icons,
			modal: async () => ({ action: null, values: {} }),
			copy: (text) => win.navigator.clipboard.writeText(text),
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
	const api = webApi({ config, base, icons });
	root.replaceChildren();
	mount(root, api);
}

if (typeof document !== "undefined" && document.getElementById("helenite-web")) start().catch((e) => console.error(e));
