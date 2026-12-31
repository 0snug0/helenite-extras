// `api.db` inside the artifact: documents in the artifact's own store (`capabilities: { db: {} }`), not SQL. One
// collection for each table and one document for each row. src/data-artifact/ is written over these calls.

/** @typedef {ReturnType<typeof artifactDb>} ArtifactDb */

const WAIT_MS = 10_000;
const NO_STORE = "Open this in Claude, signed in, to see and add entries.";

const within = (win, promise) => new Promise((ok, fail) => {
	const timer = win.setTimeout(() => fail(new Error("The data can't be reached yet. Try again in a moment.")), WAIT_MS);
	promise.then((v) => { win.clearTimeout(timer); ok(v); }, (e) => { win.clearTimeout(timer); fail(e); });
});

export function artifactDb(win = window) {
	const listeners = new Set();
	const changed = () => { for (const cb of listeners) cb(); };
	const watched = new Set();
	let opening = null;
	const store = async () => {
		opening ??= Promise.resolve(win.claude?.use?.("db")).catch(() => null);
		const found = await within(win, opening);
		if (!found) throw new Error(NO_STORE);
		return found;
	};
	const write = async (collection, id, call) => {
		await call((await store()).collection(collection).doc(id));
		changed();
	};
	return {
		id: () => win.crypto.randomUUID(),
		now: () => new Date().toISOString(),
		onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
		/** Every row of a collection, each with its `id`. */
		async all(collection) {
			const ref = (await store()).collection(collection);
			if (!watched.has(collection)) {
				watched.add(collection);
				// Changes made elsewhere (another device, your agent) draw the screen again.
				let first = true;
				ref.onSnapshot(() => { if (!first) changed(); first = false; }, () => watched.delete(collection));
			}
			const snap = await within(win, ref.get());
			return snap.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
		},
		/** Writes a whole row. */
		set: (collection, id, row) => write(collection, id, (doc) => doc.set(row)),
		/** Changes some fields of a row. */
		update: (collection, id, fields) => write(collection, id, (doc) => doc.update(fields)),
		remove: (collection, id) => write(collection, id, (doc) => doc.delete()),
	};
}
