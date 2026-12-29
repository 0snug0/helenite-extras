// The simple filters of a .base file. A statement this file does not read is "unknown": it takes no row away and it is
// named, so nothing is left out or let in without a word.
import { compare, isEmpty, sameValue, text, type Value } from '../store/rows';

/** What a filter looks at: a note, whatever it was read from. */
export interface Subject {
  /** Every tag of the note, without `#`. */
  tags: string[];
  folder: string;
  has(property: string): boolean;
  value(property: string): Value | undefined;
}

type Test = (s: Subject) => boolean | null;
export interface Filter {
  test: Test;
  /** The statements that are not read, as written. */
  unknown: string[];
  /** What a new note needs for this filter to show it. */
  seed: Seed;
}
export interface Seed {
  folder?: string;
  tags: string[];
  values: Record<string, Value>;
}

const noSeed = (): Seed => ({ tags: [], values: {} });
const all = (tests: Test[]): Test => (s) => {
  const got = tests.map((t) => t(s));
  return got.includes(false) ? false : got.includes(null) ? null : true;
};
const any = (tests: Test[]): Test => (s) => {
  const got = tests.map((t) => t(s));
  return got.includes(true) ? true : got.includes(null) ? null : false;
};
const not = (test: Test): Test => (s) => {
  const got = test(s);
  return got === null ? null : !got;
};

function join(kind: 'and' | 'or' | 'not', parts: Filter[]): Filter {
  const unknown = parts.flatMap((p) => p.unknown);
  const tests = parts.map((p) => p.test);
  if (kind === 'and') {
    const seed = noSeed();
    for (const p of parts) {
      seed.folder ??= p.seed.folder;
      seed.tags.push(...p.seed.tags);
      Object.assign(seed.values, p.seed.values);
    }
    return { test: all(tests), unknown, seed };
  }
  // A list under `not` holds when none of its statements do.
  return { test: kind === 'or' ? any(tests) : not(any(tests)), unknown, seed: (kind === 'or' && parts[0]?.seed) || noSeed() };
}

/** Reads a `filters` value: a statement, or `and`, `or`, `not` over more of them. */
export function readFilter(raw: unknown): Filter {
  if (raw === undefined || raw === null || raw === '') return { test: () => true, unknown: [], seed: noSeed() };
  if (typeof raw === 'string') return statement(raw);
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const parts = Object.entries(raw).map(([key, value]) => {
      if (key !== 'and' && key !== 'or' && key !== 'not') return unread(`${key}: ${JSON.stringify(value)}`);
      const list = (Array.isArray(value) ? value : [value]).map(readFilter);
      return list.length ? join(key, list) : readFilter(undefined);
    });
    return parts.length === 1 ? parts[0]! : join('and', parts);
  }
  return unread(JSON.stringify(raw));
}

const unread = (source: string): Filter => ({ test: () => null, unknown: [source.trim()], seed: noSeed() });

function statement(source: string): Filter {
  try {
    const p = new Parser(source);
    const f = p.or();
    p.end();
    return f;
  } catch {
    return unread(source);
  }
}

type Token = { kind: 'name' | 'op' | 'literal'; text: string; value?: Value };
const TOKEN = /\s*(?:("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(-?\d+(?:\.\d+)?)|([\p{L}_$][\p{L}\p{N}_$-]*)|(==|!=|>=|<=|&&|\|\||[()[\].,!<>]))/uy;

function tokens(source: string): Token[] {
  const out: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.trimEnd().length) {
    const m = TOKEN.exec(source);
    if (!m) throw new Error('unread');
    if (m[1]) out.push({ kind: 'literal', text: m[1], value: m[1].slice(1, -1).replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c)) });
    else if (m[2]) out.push({ kind: 'literal', text: m[2], value: Number(m[2]) });
    else if (m[3] && /^(true|false|null)$/.test(m[3])) out.push({ kind: 'literal', text: m[3], value: m[3] === 'null' ? null : m[3] === 'true' });
    else out.push({ kind: m[3] ? 'name' : 'op', text: (m[3] ?? m[4])! });
  }
  return out;
}

const COMPARE = new Set(['==', '!=', '>', '<', '>=', '<=']);

class Parser {
  private list: Token[];
  private at = 0;
  constructor(source: string) {
    this.list = tokens(source);
  }
  private is(op: string): boolean {
    return this.list[this.at]?.kind === 'op' && this.list[this.at]!.text === op;
  }
  private take(op: string): boolean {
    if (!this.is(op)) return false;
    this.at++;
    return true;
  }
  private need(op: string): void {
    if (!this.take(op)) throw new Error('unread');
  }
  end(): void {
    if (this.at < this.list.length || !this.list.length) throw new Error('unread');
  }
  or(): Filter {
    const parts = [this.and()];
    while (this.take('||')) parts.push(this.and());
    return parts.length === 1 ? parts[0]! : join('or', parts);
  }
  private and(): Filter {
    const parts = [this.one()];
    while (this.take('&&')) parts.push(this.one());
    return parts.length === 1 ? parts[0]! : join('and', parts);
  }
  private one(): Filter {
    if (this.take('!')) return join('not', [this.one()]);
    if (this.take('(')) {
      const f = this.or();
      this.need(')');
      return f;
    }
    const { property, call } = this.path();
    if (call) {
      const args = this.args();
      // `x.contains("a") == true` and longer chains are not simple.
      if (this.is('.') || COMPARE.has(this.list[this.at]?.text ?? '')) throw new Error('unread');
      return known(callFilter(property, call, args));
    }
    const op = this.list[this.at];
    if (op?.kind === 'op' && COMPARE.has(op.text)) {
      this.at++;
      return known(compareFilter(property, op.text, this.literal()));
    }
    return known({ test: (s) => !isEmpty(s.value(property)) && s.value(property) !== false && s.value(property) !== 0 });
  }
  /** `status`, `note.status`, `note["my status"]`, `file.name`, and the call at its end. */
  private path(): { property: string; call?: string } {
    const names: string[] = [];
    const first = this.list[this.at++];
    if (first?.kind !== 'name') throw new Error('unread');
    names.push(first.text);
    for (;;) {
      if (this.take('.')) {
        const n = this.list[this.at++];
        if (n?.kind !== 'name') throw new Error('unread');
        names.push(n.text);
      } else if (names.length === 1 && names[0] === 'note' && this.take('[')) {
        const n = this.list[this.at++];
        if (typeof n?.value !== 'string') throw new Error('unread');
        names.push(n.value);
        this.need(']');
      } else break;
    }
    const call = this.is('(') ? names.pop() : undefined;
    if (names[0] === 'formula' || names[0] === 'this') throw new Error('unread');
    if (names[0] === 'file') {
      if (names.length > 2 || (names.length === 1 && !call)) throw new Error('unread');
      return { property: names.join('.'), call };
    }
    if (names[0] === 'note') names.shift();
    if (names.length !== 1) throw new Error('unread');
    return { property: `note.${names[0]}`, call };
  }
  private args(): Value[] {
    const out: Value[] = [];
    this.need('(');
    while (!this.is(')')) {
      out.push(this.literal());
      if (!this.take(',')) break;
    }
    this.need(')');
    return out;
  }
  private literal(): Value {
    const t = this.list[this.at++];
    if (t?.kind === 'literal') return t.value!;
    // A fixed date reads as its text, which is how a note keeps one.
    if (t?.kind === 'name' && t.text === 'date') {
      const [v, ...rest] = this.args();
      if (typeof v === 'string' && !rest.length) return v;
    }
    throw new Error('unread');
  }
}

const known = (f: { test: Test; seed?: Partial<Seed> }): Filter => ({ test: f.test, unknown: [], seed: { ...noSeed(), ...f.seed } });
const FILE = new Set(['file.name', 'file.basename', 'file.path', 'file.folder', 'file.ext', 'file.size', 'file.tags', 'file.ctime', 'file.mtime']);
const clean = (v: Value): string => text(v).replace(/^#/, '').toLowerCase();
const items = (v: Value | undefined): Value[] => (Array.isArray(v) ? v : isEmpty(v) ? [] : [v!]);

function compareFilter(property: string, op: string, value: Value): { test: Test; seed?: Partial<Seed> } {
  if (property.startsWith('file.') && !FILE.has(property)) throw new Error('unread');
  if (op === '==' || op === '!=') {
    const same: Test = (s) => sameValue(s.value(property), value);
    if (op === '!=') return { test: not(same) };
    if (property === 'file.folder') return { test: same, seed: { folder: text(value) } };
    return { test: same, seed: property.startsWith('note.') ? { values: { [property.slice(5)]: value } } : {} };
  }
  return {
    test: (s) => {
      const v = s.value(property);
      if (isEmpty(v) || isEmpty(value)) return false;
      const d = typeof v === 'number' || typeof value === 'number' ? Number(v) - Number(value) : compare(v, value);
      return op === '>' ? d > 0 : op === '<' ? d < 0 : op === '>=' ? d >= 0 : d <= 0;
    },
  };
}

function callFilter(property: string, call: string, args: Value[]): { test: Test; seed?: Partial<Seed> } {
  if (property === 'file') {
    if (!args.length || args.some((a) => typeof a !== 'string')) throw new Error('unread');
    if (call === 'hasTag') {
      const want = args.map(clean);
      return { test: (s) => want.some((w) => s.tags.some((t) => t.toLowerCase() === w || t.toLowerCase().startsWith(`${w}/`))), seed: { tags: [text(args[0]!).replace(/^#/, '')] } };
    }
    if (args.length > 1) throw new Error('unread');
    if (call === 'inFolder') {
      const folder = text(args[0]!).replace(/^\/+|\/+$/g, '');
      return { test: (s) => !folder || s.folder === folder || s.folder.startsWith(`${folder}/`), seed: { folder } };
    }
    if (call === 'hasProperty') return { test: (s) => s.has(text(args[0]!)), seed: { values: { [text(args[0]!)]: null } } };
    throw new Error('unread');
  }
  if (property.startsWith('file.') && !FILE.has(property)) throw new Error('unread');
  if (call === 'isEmpty' && !args.length) return { test: (s) => isEmpty(s.value(property)) };
  if (!args.length) throw new Error('unread');
  const holds = (s: Subject, a: Value): boolean => {
    const v = s.value(property);
    if (Array.isArray(v)) return property === 'file.tags' || property === 'note.tags' ? v.some((x) => clean(x) === clean(a)) : v.some((x) => sameValue(x, a));
    return !isEmpty(v) && text(v).includes(text(a));
  };
  const seed = property.startsWith('note.') ? { values: { [property.slice(5)]: args[0]! } } : {};
  if (call === 'contains' && args.length === 1) return { test: (s) => holds(s, args[0]!), seed };
  if (call === 'containsAny') return { test: (s) => args.some((a) => holds(s, a)), seed };
  if (call === 'containsAll') return { test: (s) => args.every((a) => holds(s, a)) };
  if ((call === 'startsWith' || call === 'endsWith') && args.length === 1) {
    return { test: (s) => items(s.value(property)).length === 1 && text(s.value(property))[call](text(args[0]!)) };
  }
  throw new Error('unread');
}
