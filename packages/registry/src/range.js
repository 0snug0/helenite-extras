// The `helenite` range of a manifest against a Helenite version: the forms docs/dev/plugins.md lists (1.2.0, >=1.2.0,
// ^1.2.0) and no other. No Node or DOM calls, and no dependencies.
const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;
const RANGE = /^(\^|>=)?(\d+)\.(\d+)\.(\d+)$/;

const numbers = (m, from) => [Number(m[from]), Number(m[from + 1]), Number(m[from + 2])];
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** `{ form: 'exact' | 'from' | 'caret', min, below }` (`below` for a caret only), or null when it cannot be read. */
export function parseRange(range) {
  const m = typeof range === 'string' ? RANGE.exec(range.trim()) : null;
  if (!m) return null;
  const min = numbers(m, 2);
  if (m[1] === '>=') return { form: 'from', min };
  if (m[1] !== '^') return { form: 'exact', min };
  // For 0.y.z the minor must match.
  return { form: 'caret', min, below: min[0] > 0 ? [min[0] + 1, 0, 0] : [0, min[1] + 1, 0] };
}

/** The range a manifest declares: `helenite` itself, or its `version` when it is an object. null when it declares none. */
export function rangeOf(manifest) {
  const value = manifest?.helenite;
  const range = value && typeof value === 'object' ? value.version : value;
  return typeof range === 'string' && range.trim() ? range.trim() : null;
}

/** Whether `version` is in `range`; null when either cannot be read. */
export function inRange(version, range) {
  const v = typeof version === 'string' ? VERSION.exec(version.trim()) : null;
  const r = parseRange(range);
  if (!v || !r) return null;
  const at = numbers(v, 1);
  if (r.form === 'exact') return compare(at, r.min) === 0;
  return compare(at, r.min) >= 0 && (r.form === 'from' || compare(at, r.below) < 0);
}

/** What the Hub says about an item's range. An item without one loads on every version. */
export function heleniteSignal(range, current) {
  const known = typeof current === 'string' && VERSION.test(current.trim()) ? current.trim() : null;
  return { range, current: known, supported: range === null ? (known ? true : null) : inRange(known, range) };
}
