// The D1 database of one app, the same for the plugin (over the web API) and for the Worker. Every write gives a note a new
// version, and a write names the version it replaces: one that lands in between makes it answer with no row.

export const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS notes (path TEXT PRIMARY KEY, text TEXT NOT NULL, readable INTEGER NOT NULL, version TEXT NOT NULL, author TEXT NOT NULL, changed INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS store (name TEXT PRIMARY KEY, value TEXT NOT NULL, author TEXT NOT NULL, changed INTEGER NOT NULL)',
  // `people`: who may open the app. `app`: its name, settings and patterns.
  'CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, value TEXT NOT NULL)',
].join(';\n');

/** D1 takes rows up to 2 MB; this is what every provider here takes. */
export const MAX_TEXT = 900_000;

const NEW = 'lower(hex(randomblob(16)))';
export const SQL = {
  /** path, text, readable, author, changed */
  addNote: `INSERT INTO notes (path, text, readable, version, author, changed) VALUES (?1, ?2, ?3, ${NEW}, ?4, ?5) ON CONFLICT (path) DO NOTHING RETURNING path`,
  /** … and the version it replaces */
  replaceNote: `UPDATE notes SET text = ?2, readable = ?3, version = ${NEW}, author = ?4, changed = ?5 WHERE path = ?1 AND version = ?6 RETURNING path`,
  /** For a path the app may write and not read: what is there cannot be shown, so no version is known. */
  putNote: `INSERT INTO notes (path, text, readable, version, author, changed) VALUES (?1, ?2, ?3, ${NEW}, ?4, ?5) ON CONFLICT (path) DO UPDATE SET text = excluded.text, readable = excluded.readable, version = excluded.version, author = excluded.author, changed = excluded.changed RETURNING path`,
  removeNote: 'DELETE FROM notes WHERE path = ?1 AND version = ?2 RETURNING path',
  setMeta: 'INSERT INTO meta (name, value) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET value = excluded.value',
  /** name, value, author, changed */
  setStore: 'INSERT INTO store (name, value, author, changed) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (name) DO UPDATE SET value = excluded.value, author = excluded.author, changed = excluded.changed',
  addStore: 'INSERT INTO store (name, value, author, changed) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (name) DO NOTHING',
} as const;

/** The Worker's own addresses. No app file can have a name that starts with `__` (pack.ts). */
export const PREFIX = '/__deploy/';
