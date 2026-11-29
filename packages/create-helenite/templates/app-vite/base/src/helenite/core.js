// The framework-free data layer every adapter wraps: reading notes through the capability api, with a cache, a
// subscription and a refresh. Adapters only turn `store.subscribe` into their framework's idiom (a hook, a Svelte
// store, a Vue ref); the query, the cache and `update` live here, once.

/** Ordered keys, so { a, b } and { b, a } hit the same cache entry. */
const keyOf = ({ from, where }) => JSON.stringify([from ?? null, Object.entries(where ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))]);

/** A note as the app sees it: the frontmatter at `fm`, the rest beside it. */
const toNote = (n) => ({ path: n.path, basename: n.basename, mtime: n.mtime, fm: n.frontmatter ?? {} });

/** Applies the client-side options of useNotes: `filter(note)`, `sort(a, b)` and `limit`. */
export function select(notes, { filter, sort, limit } = {}) {
	let out = filter ? notes.filter(filter) : notes;
	if (sort) out = [...out].sort(sort);
	return limit != null ? out.slice(0, limit) : out;
}

export function createNotes(api) {
	const stores = new Map();

	function query(spec) {
		const key = keyOf(spec);
		let store = stores.get(key);
		if (store) return store;
		const listeners = new Set();
		let state = { status: "loading", notes: [], error: null };
		const set = (next) => { state = { ...state, ...next }; listeners.forEach((fn) => fn(state)); };
		const refresh = async () => {
			// `from` is one glob or a list of them (the host takes one glob per call, so a list is merged here).
			const globs = Array.isArray(spec.from) ? spec.from : [spec.from];
			try {
				const lists = await Promise.all(globs.map((from) => api.notes.query({ from, where: spec.where })));
				set({ status: "ready", notes: lists.flat().map(toNote), error: null });
			}
			catch (error) { set({ status: "error", error }); }
		};
		store = { get: () => state, subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, refresh };
		stores.set(key, store);
		refresh();
		return store;
	}

	return {
		query,
		/** The note's text, frontmatter included (api.vault.read). */
		read: (path) => api.vault.read(path),
		/** Patches a note's frontmatter (`null` deletes a key), then reloads every query so lists show the change. */
		async update(path, patch) {
			await api.notes.update(path, patch);
			await Promise.all([...stores.values()].map((s) => s.refresh()));
		},
		refreshAll: () => Promise.all([...stores.values()].map((s) => s.refresh())),
	};
}

/**
 * Route values travel as strings; an empty one is the same as none. The host keeps only what a link may carry, so the
 * rest is dropped here too (with a warning): otherwise the app would show a screen Back never returns to.
 */
function routeOf(params) {
	const out = {};
	for (const [k, v] of Object.entries(params ?? {})) {
		if (v == null || v === "") continue;
		const value = String(v);
		if (/^[A-Za-z][\w-]{0,40}$/.test(k) && /^[\w.:/-]{1,200}$/.test(value) && Object.keys(out).length < 10) out[k] = value;
		else console.warn(`route: dropped ${k}=${value} (values are short ids without spaces, at most 10 keys)`);
	}
	return out;
}

/**
 * Where the app is, kept in step with the tab's Back and Forward buttons. Every app must work with them, so every screen
 * change (a section, an opened item, a wizard step) goes through `go`, never through component state alone.
 * Values are short ids (letters, digits, _ . : / -, at most 10 keys): the host drops any other, a path with a space
 * among them. `page` is the multi-page shell's ctx when the app is one of its pages; the shell keeps the history then,
 * and the key `page` names the shell's page, so a route there cannot use it.
 */
export function createRoute(api, page = null) {
	const listeners = new Set();
	const own = (next) => { const to = routeOf(next); if (page) delete to.page; return to; };
	let params = own(page ? page.params : api.view?.params);
	const set = (next) => { params = next; listeners.forEach((fn) => fn(params)); };
	// An embed has no tab buttons of its own. `replace` updates the current history entry instead of adding one.
	const report = (replace) => { if (api.view?.placement !== "embed") api.view?.page?.(params, { replace }); };
	let off;
	if (page) off = page.onParams?.((next) => set(own(next)));
	else {
		report(true);
		// Back, Forward and deep links arrive here. Reporting what Back sent adds nothing; a deep link adds an entry.
		off = api.view?.onNavigate?.((next) => { set(own(next)); report(false); });
	}
	return {
		get: () => params,
		subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
		go(next, { replace = false } = {}) {
			if (page) return page.go(page.id, own(next));
			set(own(next));
			report(replace);
		},
		dispose: () => { off?.(); listeners.clear(); },
	};
}
