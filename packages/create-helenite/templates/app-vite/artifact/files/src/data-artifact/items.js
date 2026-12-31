// The artifact's side of src/data/items.js: the same functions, over documents instead of SQL. One file like this for
// each file of src/data/ that the screens import; the artifact's build swaps them in.

/** @typedef {import("../artifact/db.js").ArtifactDb} Db */

/** The items, newest first. @param {Db} db */
export const list = async (db) => (await db.all("items")).sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));

/** Adds an item and gives back its id. @param {Db} db @param {string} title */
export async function add(db, title) {
	const id = db.id();
	const now = db.now();
	await db.set("items", id, { title, created_at: now, updated_at: now });
	return id;
}

/** @param {Db} db @param {string} id @param {string} title */
export const rename = (db, id, title) => db.update("items", id, { title, updated_at: db.now() });

/** @param {Db} db @param {string} id */
export const remove = (db, id) => db.remove("items", id);
