#!/usr/bin/env node
// `npm run check:db`: tries an app's database on SQLite (what Helenite runs) and on Postgres (PGlite, in memory), so that
// the app can move to a host later. It runs migrations/*.sql in order on both, then prepares every statement that the
// files of src/data/ export as `sql`. No rows are written, and the app's own data is never opened.
// It came with the app from create-helenite and needs no change.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = resolve(process.argv[2] ?? '.');
const problems = [];
const problem = (where, text) => problems.push(`${where}: ${String(text).split('\n')[0]}`);
const stop = (message) => {
  console.error(`check:db: ${message}`);
  process.exit(1);
};

/** `?` as Postgres's `$1`, `$2`, …, leaving text in quotes and comments alone. */
function numbered(sql) {
  let n = 0;
  return sql.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\/|\?/g, (m) => (m === '?' ? `$${++n}` : m));
}

/** Every file under `at` with one of these endings. */
const filesIn = (at, ending) => (existsSync(at) ? readdirSync(at, { recursive: true }).map(String).filter((f) => ending.test(f)).sort().map((f) => join(at, f)) : []);

function readMigrations() {
  const at = join(dir, 'migrations');
  const names = existsSync(at) ? readdirSync(at).filter((n) => n.endsWith('.sql')).sort() : [];
  if (!names.length) stop('there is no migrations/0001-start.sql, so the app has no tables.');
  const seen = new Map();
  for (const name of names) {
    const number = /^(\d{4})-[a-z0-9][a-z0-9-]*\.sql$/.exec(name)?.[1];
    if (!number || number === '0000') problem(`migrations/${name}`, 'name it with four digits and a word, such as 0002-ratings.sql');
    else if (seen.has(number)) problem(`migrations/${name}`, `the number ${number} is taken by ${seen.get(number)}`);
    else seen.set(number, name);
  }
  return names.map((name) => ({ name, sql: readFileSync(join(at, name), 'utf8') }));
}

/** Each statement of `sql`, with the name a problem is reported under. */
async function readStatements() {
  const out = [];
  for (const file of filesIn(join(dir, 'src/data'), /\.m?js$/)) {
    const shown = relative(dir, file);
    let sql;
    try {
      ({ sql } = await import(pathToFileURL(file).href));
    } catch (e) {
      problem(shown, `could not be loaded (it may import only other files of src/data/): ${e.message}`);
      continue;
    }
    if (sql === undefined) continue; // a helper with no statements of its own
    if (!sql || typeof sql !== 'object') { problem(shown, '`sql` must be an object of statements, by name'); continue; }
    for (const [name, text] of Object.entries(sql)) {
      if (typeof text === 'string') out.push({ where: `${shown} ${name}`, sql: text });
      else problem(`${shown} ${name}`, 'must be the statement as text, so that it can be tried here');
    }
  }
  return out;
}

/** SQL outside src/data/: a call of the database in a screen. */
function checkScreens() {
  for (const file of filesIn(join(dir, 'src'), /\.(?:[mc]?js|jsx|ts|tsx)$/)) {
    const shown = relative(dir, file).replaceAll('\\', '/');
    if (shown.startsWith('src/data/')) continue;
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (/\bdb\??\.(?:query|run|batch)\(/.test(line)) problem(`${shown}:${i + 1}`, 'SQL belongs in src/data/: call a function from there');
    });
  }
}

async function databases() {
  const { DatabaseSync } = await import('node:sqlite').catch(() => stop(`this needs Node 22.13 or newer (this is ${process.version}).`));
  const { PGlite } = await import('@electric-sql/pglite').catch(() => stop('@electric-sql/pglite is not installed: run npm install first.'));
  const sqlite = new DatabaseSync(':memory:');
  const pg = await PGlite.create();
  return [
    { name: 'SQLite', run: (sql) => sqlite.exec(sql), prepare: (sql) => sqlite.prepare(sql) },
    { name: 'Postgres', run: (sql) => pg.exec(sql), prepare: (sql) => pg.describeQuery(numbered(sql)) },
  ];
}

const migrations = readMigrations();
const statements = await readStatements();
checkScreens();
for (const db of await databases()) {
  let made = true;
  for (const { name, sql } of migrations) {
    try {
      await db.run(sql);
    } catch (e) {
      problem(`migrations/${name} on ${db.name}`, e.message);
      made = false; // the later files and the statements build on this one
      break;
    }
  }
  if (!made) continue;
  for (const { where, sql } of statements) {
    try {
      await db.prepare(sql);
    } catch (e) {
      problem(`${where} on ${db.name}`, e.message);
    }
  }
}

if (problems.length) {
  console.error(`${problems.join('\n')}\n\ncheck:db: ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}. The SQL that runs on both: "The SQL to write" in https://github.com/0snug0/helenite-extras/blob/main/docs/dev/vault-apps.md#database`);
  process.exit(1);
}
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
console.log(`check:db: ${count(migrations.length, 'migration')} and ${count(statements.length, 'statement')} run on SQLite and Postgres.`);
process.exit(0);
