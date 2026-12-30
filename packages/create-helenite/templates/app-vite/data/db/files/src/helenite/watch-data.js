// Reading the app's own database, kept up to date: the part every framework shares.

/**
 * Calls `cb({ data, loading, error, refresh })` now and after every change to the database, whoever made it: this view,
 * another one, or an agent. `read` gets `api.db`: `const stop = watchData(api.db, list, draw)`. Returns the unsubscribe.
 */
export function watchData(db, read, cb) {
	let state = { data: undefined, loading: true, error: null };
	let turn = 0;
	const set = (next) => cb((state = { ...state, ...next, refresh }));
	async function refresh() {
		const mine = ++turn; // a slow answer never replaces a newer one
		try {
			if (!db) throw new Error("This Helenite has no database for apps yet. Update Helenite, then open the app again.");
			const data = await read(db);
			if (mine === turn) set({ data, loading: false, error: null });
		}
		catch (error) { if (mine === turn) set({ loading: false, error }); }
	}
	set({});
	refresh();
	const off = db?.onChange(refresh);
	return () => { turn++; off?.(); };
}
