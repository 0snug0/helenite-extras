// An app's migration files, as its gateway is sent them. The names and the hash are Helenite's
// (packages/apps-runtime/src/main/db/place.ts and migrate.ts in its repository).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { splitStatements } from './sql';

export interface Migration { number: number; name: string; hash: string; statements: string[] }

export function readMigrations(appDir: string): Migration[] {
  const dir = path.join(appDir, 'migrations');
  let names: string[] = [];
  try {
    names = fs.readdirSync(dir);
  } catch {}
  return names.filter((n) => /^\d{4}-[a-z0-9][a-z0-9-]*\.sql$/.test(n)).sort().map((name) => {
    const sql = fs.readFileSync(path.join(dir, name), 'utf8');
    return { number: Number(name.slice(0, 4)), name, hash: createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex'), statements: splitStatements(sql) };
  });
}

/** How many indexes each table has, besides the one behind its id. */
export function indexesOf(migrations: Migration[]): Map<string, number> {
  const on = new Map<string, string>();
  const inline = new Map<string, number>();
  for (const sql of migrations.flatMap((m) => m.statements)) {
    const text = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').toLowerCase();
    const make = /^\s*create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?(\w+)\s+on\s+(\w+)/.exec(text);
    if (make) on.set(make[1]!, make[2]!);
    const drop = /^\s*drop\s+index\s+(?:if\s+exists\s+)?(\w+)/.exec(text);
    if (drop) on.delete(drop[1]!);
    const table = /^\s*create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)/.exec(text);
    // A `unique` of the table's own is an index too.
    if (table) inline.set(table[1]!, (text.match(/\bunique\b/g) ?? []).length);
  }
  const out = new Map(inline);
  for (const t of on.values()) out.set(t, (out.get(t) ?? 0) + 1);
  return out;
}
