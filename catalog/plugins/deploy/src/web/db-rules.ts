// What a gateway lets through, whoever asks: one statement that reads or changes rows of the app's own tables. Helenite
// checks its full rules first (packages/apps-runtime/src/main/db/portable.ts in its repository); this does not trust that.

export type Verb = 'select' | 'insert' | 'update' | 'delete' | 'create' | 'alter' | 'drop';
export type DbValue = string | number | null;
export type DbRow = Record<string, DbValue>;

export class GatewayError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400) {
    super(message);
  }
}
const bad = (message: string): never => {
  throw new GatewayError('bad-request', message);
};
const refuse = (what: string): never => {
  throw new GatewayError('not-portable', `${what} is not for an app's own database.`);
};

export interface Token {
  kind: 'word' | 'string' | 'number' | 'op';
  /** Words in lower case, everything else as written. */
  text: string;
  start: number;
  end: number;
}

const FUNCTIONS = new Set('count sum min max avg coalesce nullif lower upper length abs trim ltrim rtrim replace substr row_number rank dense_rank lag lead'.split(' '));
/** Words that may stand before a bracket without calling anything. */
const BEFORE_BRACKET = new Set((
  'select from where and or not in exists between like escape as on using join values set by having order limit offset union all intersect except distinct case when then else end cast over partition '
  + 'filter conflict check default key references unique rows range groups is with returning'
).split(' '));
const VERBS: Verb[] = ['select', 'insert', 'update', 'delete'];
const DDL: Verb[] = ['create', 'alter', 'drop', 'insert', 'update', 'delete'];

export function tokenize(sql: string): Token[] {
  const out: Token[] = [];
  if (sql.includes('\0')) bad('The SQL has a zero byte in it.');
  for (let i = 0; i < sql.length; ) {
    const c = sql[i]!;
    const push = (kind: Token['kind'], end: number) => {
      const raw = sql.slice(i, end);
      out.push({ kind, text: kind === 'word' ? raw.toLowerCase() : raw, start: i, end });
      i = end;
    };
    if (/\s/.test(c)) i++;
    else if (sql.startsWith('--', i)) {
      const n = sql.indexOf('\n', i);
      i = n < 0 ? sql.length : n + 1;
    } else if (sql.startsWith('/*', i)) {
      const n = sql.indexOf('*/', i + 2);
      // Postgres nests comments and SQLite does not, so one inside another hides a different part on each.
      if (n < 0 || sql.slice(i + 2, n).includes('/*')) bad('A comment is not closed.');
      i = n + 2;
    } else if (c === "'") {
      let j = i + 1;
      for (;;) {
        const n = sql.indexOf("'", j);
        if (n < 0) bad('A text value is not closed.');
        j = n + 1;
        if (sql[j] !== "'") break;
        j++;
      }
      push('string', j);
    } else if (/[A-Za-z_]/.test(c)) {
      let j = i + 1;
      while (j < sql.length && /\w/.test(sql[j]!)) j++;
      if (sql[j] === "'") refuse('A text value with a letter in front of it');
      push('word', j);
    } else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(sql[i + 1] ?? ''))) push('number', i + /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(sql.slice(i))![0].length);
    else if (/["`[\]$:@#\\{}]/.test(c) || c > '~') refuse(`The character ${c}`);
    else push('op', i + (/^(\|\||<=|>=|<>|!=|<<|>>)/.exec(sql.slice(i, i + 2))?.[0].length ?? 1));
  }
  while (out.at(-1)?.text === ';') out.pop();
  return out;
}

export interface Checked {
  sql: string;
  verb: Verb;
  tokens: Token[];
  /** How many `?` it has. */
  params: number;
  /** The table it says it changes. */
  changes: string | null;
}

/** The index of the bracket that closes the one at `i`. */
export function closing(t: Token[], i: number): number {
  for (let depth = 0; i < t.length; i++) {
    if (t[i]!.kind !== 'op') continue;
    if (t[i]!.text === '(') depth++;
    else if (t[i]!.text === ')' && --depth === 0) return i;
  }
  return bad('A bracket is not closed.');
}

export function check(sql: unknown, o: { migration?: boolean } = {}): Checked {
  if (typeof sql !== 'string') return bad('The SQL must be text.');
  const t = tokenize(sql);
  if (!t.length) bad('There is no SQL to run.');
  let first = 0;
  if (t[0]!.text === 'with') while (first < t.length && !VERBS.includes(t[first]!.text as Verb)) first = t[first]!.text === '(' ? closing(t, first) + 1 : first + 1;
  const verb = t[first]?.text as Verb;
  if (t[first]?.kind !== 'word' || !(o.migration ? DDL : VERBS).includes(verb)) bad(o.migration ? 'A migration creates, alters and drops tables and indexes, and changes rows.' : 'Only select, insert, update and delete.');
  if (['create', 'alter', 'drop'].includes(verb)) {
    const at = t[first + 1]?.text === 'unique' ? first + 2 : first + 1;
    if (!['table', 'index'].includes(t[at]?.text ?? '')) bad('A migration makes only tables and indexes.');
  }
  let params = 0;
  t.forEach((x, i) => {
    if (x.kind === 'op') {
      if (x.text === ';') bad('One statement at a time.');
      if (x.text === '?') params++;
      return;
    }
    if (x.kind !== 'word') return;
    if (/^(_helenite|sqlite_|pragma_|pg_|_cf_|information_schema$)/.test(x.text)) refuse(`The name ${x.text}`);
    if (/^(pragma|attach|detach|vacuum|returning|into)$/.test(x.text) && !(x.text === 'into' && t[i - 1]?.text === 'insert')) refuse(`"${x.text}"`);
    if (t[i + 1]?.text !== '(' || FUNCTIONS.has(x.text) || BEFORE_BRACKET.has(x.text)) return;
    // The names a statement gives with `with`, and the tables whose columns it lists.
    const before = t[i - 1]?.text ?? '';
    if (['into', 'references', 'with', 'recursive', 'table', 'on', 'exists'].includes(before)) return;
    if (before === ',' && t[closing(t, i + 1) + 1]?.text === 'as') return;
    refuse(`${x.text}()`);
  });
  const changes = verb === 'select' ? null : (t[first + (verb === 'update' ? 1 : 2)]?.text ?? null);
  return { sql: sql.slice(0, t.at(-1)!.end), verb, tokens: t, params, changes };
}

const NAME = /^[a-z][a-z0-9_]*$/;
export const isName = (v: unknown): v is string => typeof v === 'string' && NAME.test(v) && v.length < 64;

/** The values of a statement, as a database stores them. */
export function values(given: unknown, count: number): DbValue[] {
  const list = given ?? [];
  if (!Array.isArray(list) || list.length !== count) return bad(`The SQL has ${count} ? and ${Array.isArray(list) ? list.length : 'no list of'} values were given.`);
  return list.map((v, i) => {
    if (v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return bad(`Value ${i + 1} must be text, a number, true, false or null.`);
  });
}
