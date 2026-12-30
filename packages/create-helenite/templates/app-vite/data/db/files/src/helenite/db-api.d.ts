// The types of `api.db`, the app's own database, for the JSDoc in src/data/. Helenite provides the database itself.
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
