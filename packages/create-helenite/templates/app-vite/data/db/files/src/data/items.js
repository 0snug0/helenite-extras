// Everything the app knows about its items: the SQL and the functions the screens call. One file like this for each kind
// of record. It imports nothing from the screens, so `npm run check:db` can load it and try every statement in `sql`.

/** @typedef {import("../helenite/db-api").Db} Db */
/** @typedef {{ id: string, title: string, created_at: string, updated_at: string }} Item */

/** Every statement, by name. `?` stands for each value, in order. */
export const sql = {
	list: "select id, title, created_at, updated_at from items order by created_at desc, id",
	add: "insert into items (id, title, created_at, updated_at) values (?, ?, ?, ?)",
	rename: "update items set title = ?, updated_at = ? where id = ?",
	remove: "delete from items where id = ?",
};

/**
 * The items, newest first.
 * @param {Db} db
 * @returns {Promise<Item[]>}
 */
export const list = (db) => db.query(sql.list);

/**
 * Adds an item and gives back its id.
 * @param {Db} db
 * @param {string} title
 * @returns {Promise<string>}
 */
export async function add(db, title) {
	const id = db.id();
	const now = db.now();
	await db.run(sql.add, [id, title, now, now]);
	return id;
}

/**
 * @param {Db} db
 * @param {string} id
 * @param {string} title
 */
export const rename = (db, id, title) => db.run(sql.rename, [title, db.now(), id]);

/**
 * @param {Db} db
 * @param {string} id
 */
export const remove = (db, id) => db.run(sql.remove, [id]);
