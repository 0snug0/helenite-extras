// The page around a sealed frame at a Helenite address, and where the app is in the address bar.

/** How long a sealed frame waits for the page around it before it runs without one. */
const FRAME_WAIT_MS = 4000;

/**
 * The page around a sealed frame, or null when there is none: the window is not framed, has an origin of its own (a site
 * someone embeds), or nobody answers. `doc` is this document's path under the app's root; the answer carries the app's
 * public address (`base`), the path in the address bar (`path`, with query and hash) and the account's other apps that are
 * online (`apps`, id to address), which an older page leaves out.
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
		apps: {},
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
				resolve(Object.assign(page, { base: m.base, path: m.path, apps: m.apps ?? {} }));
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
export function placeOf(win, base, page) {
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
