// The text of an app's migration files.
import { tokenize } from '@helenite/db-gateway';

/** The statements of a file, without empty ones. */
export function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let from = 0;
  let some = false;
  const add = (to: number) => some && out.push(sql.slice(from, to).trim());
  for (const t of tokenize(sql)) {
    if (t.kind === 'op' && t.text === ';') {
      add(t.start);
      from = t.end;
      some = false;
    } else some = true;
  }
  add(sql.length);
  // `tokenize` leaves out the last sign.
  return out.map((s) => s.replace(/;\s*$/, ''));
}
