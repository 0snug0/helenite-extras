// What `api.db` looks at before a statement leaves the page. The gateway checks the SQL itself, and the app has met the
// Mac's full rules there: this is only what the gateway cannot tell or would let pass.

export const failed = (code, message) => Object.assign(new Error(message), { code });

const VERBS = ["select", "insert", "update", "delete"];
const WRONG_CALL = {
	query: "api.db.query only reads: use api.db.run to change rows",
	run: "api.db.run only changes rows: use api.db.query to read, and a migration to change tables",
	batch: "api.db.batch reads and changes rows: change tables in a migration",
};
const ALLOWED = { query: ["select"], run: VERBS.slice(1), batch: VERBS };

/** The table a statement changes, or null for a `select`. `use` is the call it came with. */
function changedBy(sql, use) {
	if (typeof sql !== "string") throw failed("bad-request", "the SQL must be text");
	const plain = sql.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[^]*?\*\//g, (m) => (m[0] === "'" ? "''" : " "));
	const words = plain.toLowerCase().match(/\w+|[^\s\w]/g) ?? [];
	let at = 0;
	// After `with a as (…)` the statement starts at the first verb outside the brackets.
	if (words[0] === "with") for (let depth = 0; at < words.length && (depth || !VERBS.includes(words[at])); at++) depth += { "(": 1, ")": -1 }[words[at]] ?? 0;
	const verb = words[at];
	if (!ALLOWED[use].includes(verb)) throw failed("bad-request", WRONG_CALL[use]);
	return verb === "select" ? null : words[at + (verb === "update" ? 1 : 2)] ?? null;
}

/** The values as they are sent. JSON would turn NaN and undefined into null, and a Date into text, with no word of it. */
function checkedValues(params) {
	const list = params ?? [];
	if (!Array.isArray(list)) throw failed("bad-request", "the values must be a list");
	return Array.from(list, (v, i) => {
		if (v === null || typeof v === "string" || typeof v === "boolean" || Number.isFinite(v)) return v;
		throw failed("bad-request", `value ${i + 1} must be text, a finite number, true, false or null`);
	});
}

/** Statements ready to send, and the tables they name as changed. */
export function planOf(statements, use) {
	if (!Array.isArray(statements) || !statements.every(Array.isArray)) throw failed("bad-request", "give the statements as a list of [sql, values]");
	const changed = statements.map(([sql]) => changedBy(sql, use)).filter((table) => table !== null);
	return { statements: statements.map(([sql, params]) => [sql, checkedValues(params)]), changed: [...new Set(changed)] };
}

/** For each table, those that refer to it: a delete there may reach them. `tables` as `db.state` gives them. */
export function referrers(tables) {
	const to = {};
	for (const t of tables ?? []) for (const ref of t.refs) (to[ref.table] ??= []).push(t.name);
	return to;
}

/** `changed` and every table that refers to one of them, at any depth. One too many does no harm, one too few hides a change. */
export function reached(changed, refs) {
	const all = new Set(changed);
	for (const table of all) for (const from of refs[table] ?? []) all.add(from); // a set also walks what is added on the way
	return [...all];
}
