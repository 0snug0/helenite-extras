// An app's SQL, written for SQLite and Postgres alike, as Postgres has to be told it to give the same answers.
import { closing, type Token } from '@helenite/db-gateway';

/** Where a pattern after `like` ends: one value, or several joined with ||. */
function endOfValue(t: Token[], i: number): number {
  for (;;) {
    if (t[i]?.text === '(') i = closing(t, i) + 1;
    else if (t[i]?.text === 'case') {
      for (let depth = 0; i < t.length; i++) {
        if (t[i]!.text === 'case') depth++;
        else if (t[i]!.text === 'end' && --depth === 0) break;
      }
      i++;
    } else {
      i++;
      if (t[i]?.text === '.') i += 2;
      if (t[i]?.text === '(') i = closing(t, i) + 1;
    }
    if (t[i]?.text !== '||') return i;
    i++;
  }
}

/** The words that end one term of an `order by`, outside any bracket. */
const ENDS_ORDER = new Set(['limit', 'offset', 'rows', 'range', 'groups', 'union', 'intersect', 'except']);

/**
 * `?` becomes $1, $2, …. Then what differs:
 * - `like` ignores the case of a to z, and has no escape sign unless it names one.
 * - Nulls come first, and last with `desc`.
 * - `lower` and `upper` know only a to z, and text sorts by its characters: Postgres's collation "C".
 * - `avg` gives a double, and a cast to a whole number cuts off instead of rounding.
 */
export function toPostgres(sql: string, t: Token[], o: { ddl?: boolean } = {}): string {
  /** What to put in front of the token at an index, and what to write in its place. */
  const before = new Map<number, string>();
  const instead = new Map<number, string>();
  // What is found later ends sooner, so at the same place a pattern's end comes before that of what it stands in.
  const put = (i: number, text: string, first = false) => before.set(i, first ? text + (before.get(i) ?? '') : (before.get(i) ?? '') + text);
  let n = 0;
  /** The open brackets around a token: whether each is that of a `cast`, or an `order by` runs in it. */
  const around: { order: { desc: boolean; nulls: boolean } | null }[] = [{ order: null }];
  const endTerm = (i: number) => {
    const { order } = around.at(-1)!;
    if (order && !order.nulls) put(i, order.desc ? ' nulls last ' : ' nulls first ');
  };
  for (let i = 0; i < t.length; i++) {
    const { kind, text } = t[i]!;
    const top = around.at(-1)!;
    if (kind === 'op') {
      if (text === '?') instead.set(i, `$${++n}`);
      else if (text === '(') around.push({ order: null });
      else if (text === ')') (endTerm(i), around.length > 1 && around.pop());
      else if (text === ',' && top.order) (endTerm(i), (top.order = { desc: false, nulls: false }));
      continue;
    }
    if (kind !== 'word') continue;
    const calls = t[i + 1]?.text === '(';
    if (top.order) {
      if (text === 'desc') top.order.desc = true;
      else if (text === 'nulls') top.order.nulls = true;
      else if (ENDS_ORDER.has(text)) (endTerm(i), (top.order = null));
    }
    if (text === 'by' && t[i - 1]?.text === 'order') top.order = { desc: false, nulls: false };
    if (text === 'like') {
      instead.set(i, 'ilike');
      const end = endOfValue(t, i + 1);
      if (t[end]?.text !== 'escape') put(end, " escape '' ", true);
    }
    if ((text === 'lower' || text === 'upper') && calls) (put(i + 2, '('), put(closing(t, i + 1), ') collate "C"'));
    if (text === 'avg' && calls) {
      const from = t[i + 2]?.text === 'distinct' || t[i + 2]?.text === 'all' ? i + 3 : i + 2;
      put(from, '(');
      put(closing(t, i + 1), ')::double precision');
    }
    if (text === 'cast' && calls) {
      const end = closing(t, i + 1);
      if (t[end - 1]?.text === 'bigint' && t[end - 2]?.text === 'as') (put(i + 2, 'trunc(('), put(end - 2, ')::numeric) '));
    }
    if (o.ddl && text === 'text' && t[i - 1]?.kind === 'word' && t[i - 1]!.text !== 'as') put(i + 1, ' collate "C" ', true);
  }
  endTerm(t.length);
  let out = '';
  let at = 0;
  t.forEach((x, i) => {
    out += sql.slice(at, x.start) + (before.get(i) ?? '') + (instead.get(i) ?? sql.slice(x.start, x.end));
    at = x.end;
  });
  return out + (before.get(t.length) ?? '');
}
