// The types of `api.db`, the app's own database, and of `api.visitor()`, for the JSDoc in src/data/. Helenite provides both.
export type DbValue = string | number | boolean | null;

export interface Db {
	/** The rows of one `select`. An expression needs a name: `count(*) as total`. */
	query<T = any>(sql: string, params?: DbValue[]): Promise<T[]>;
	/** One `insert`, `update` or `delete`. An update must set `updated_at`. */
	run(sql: string, params?: DbValue[]): Promise<{ changes: number }>;
	/** Several statements as one transaction, all or none. */
	batch(statements: Array<[sql: string, params?: DbValue[]]>): Promise<Array<any[] | { changes: number }>>;
	/** After every change to the database. `tables` is null when a script wrote. Returns an unsubscribe. */
	onChange(cb: (change: { tables: string[] | null }) => void): () => void;
	/** A new row's id. */
	id(): string;
	/** The time now, as every date is kept: UTC text. */
	now(): string;
}

/** Who has the app open. In an older Helenite `api.visitor` is not there: check `typeof api.visitor === "function"`. */
export interface Visitor {
	/** Null when nobody is signed in, or when it is not known. */
	email: string | null;
	/** Whether the app is theirs. */
	owner: boolean;
}
export type GetVisitor = () => Promise<Visitor>;
