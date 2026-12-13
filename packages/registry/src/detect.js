// What an item's code is seen to use. It reads tokens (the Check page's lexer), never runs anything, and can be fooled:
// show it as "detected", not as proof. No Node or DOM calls.
import { lex } from '../../plugin-studio/src/check/js.js';

const MODULES = new Map(
  Object.entries({
    shell: ['child_process'],
    files: ['fs', 'fs/promises', 'original-fs', 'fs-extra'],
    network: ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'ws'],
  }).flatMap(([id, mods]) => mods.map((m) => [m, id])),
);
const IMPORTERS = new Set(['require', '__require', 'import']);
const SOCKETS = new Set(['XMLHttpRequest', 'WebSocket', 'EventSource']);
const GLOBALS = new Set(['window', 'globalThis', 'self', 'activeWindow']);
/** `x.fetch(` that is the host's way onto the network, not a method that happens to be called fetch. */
const FETCH_OWNERS = new Set([...GLOBALS, 'net', 'ctx']);
const VAULT_CALLS = new Set(['read', 'cachedRead', 'readBinary', 'modify', 'modifyBinary', 'create', 'createBinary', 'createFolder', 'delete', 'trash', 'append', 'process', 'rename', 'copy', 'write', 'list', 'adapter', 'getFiles', 'getMarkdownFiles']);

const PAIRS = { ')': '(', ']': '[', '}': '{' };

/** Each opening bracket's closing one, found in one pass: hostile input must not make each look-ahead walk the file. */
function brackets(tokens) {
  const close = new Map();
  const open = { '(': [], '[': [], '{': [] };
  tokens.forEach(({ t, v }, i) => {
    if (t !== 'punct') return;
    if (Object.hasOwn(open, v)) open[v].push(i);
    else if (Object.hasOwn(PAIRS, v) && open[PAIRS[v]].length) close.set(open[PAIRS[v]].pop(), i);
  });
  return close;
}

const NOT_FUNCTIONS = new Set(['if', 'for', 'while', 'switch', 'catch', 'with']);
/** How far a TypeScript return type is looked through for the body. */
const RETURN_TYPE = 60;

/** Which tokens are in the body of a function whose parameter is called `fetch`: a bare `fetch()` there is that. */
function ownFetch(tokens, close) {
  const starts = new Int32Array(tokens.length + 1);
  const open = [];
  for (let i = 0; i < tokens.length; i++) {
    const { t, v } = tokens[i];
    if (t === 'punct' && v === '(') open.push(i);
    else if (t === 'punct' && v === ')') open.pop();
    else if (v === 'fetch' && open.length && ['(', ',', '{'].includes(tokens[i - 1]?.v) && [',', ')', ':', '=', '?', '}'].includes(tokens[i + 1]?.v)) {
      const from = open.at(-1);
      if (NOT_FUNCTIONS.has(tokens[from - 1]?.v) || !close.has(from)) continue;
      let j = close.get(from) + 1;
      if (tokens[j]?.v === ':') for (const stop = j + RETURN_TYPE; j < stop && tokens[j] && !['{', '=>', ';'].includes(tokens[j].v); ) j++;
      if (tokens[j]?.v === '=>') j++;
      if (tokens[j]?.v !== '{') continue;
      starts[j + 1]++;
      starts[close.get(j) ?? tokens.length]--;
    }
  }
  let depth = 0;
  return Array.from(tokens, (_, k) => (depth += starts[k]) > 0);
}

/** The capability ids one source file is seen to use: network, shell, files, eval, vault. */
export function detectCode(source, { jsx = false } = {}) {
  const found = new Set();
  const { tokens } = lex(source, { jsx });
  const at = (i) => (tokens[i]?.t === 'str' ? undefined : tokens[i]?.v);
  const close = brackets(tokens);
  const local = ownFetch(tokens, close);
  /** Whether the `(` at `open` closes right before a `{`: a function or method being defined, not a call. */
  const isDefinition = (open) => tokens[close.get(open) + 1]?.v === '{';
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k];
    if (tok.t === 'str') {
      const by = tokens[k - 1]?.v === '(' ? at(k - 2) : at(k - 1);
      if (IMPORTERS.has(by) || by === 'from') {
        const id = MODULES.get(tok.v.replace(/^node:/, ''));
        if (id) found.add(id);
      }
      continue;
    }
    if (tok.t !== 'id') continue;
    const dotted = at(k - 1) === '.' || at(k - 1) === '?.';
    const owner = dotted ? at(k - 2) : null;
    const called = at(k + 1) === '(';
    if (tok.v === 'fetch' && called && at(k - 1) !== 'function' && (dotted ? FETCH_OWNERS.has(owner) : !local[k]) && !isDefinition(k + 1)) found.add('network');
    else if ((tok.v === 'requestUrl' || tok.v === 'sendBeacon') && called && !isDefinition(k + 1)) found.add('network');
    else if (SOCKETS.has(tok.v) && (at(k - 1) === 'new' || (GLOBALS.has(owner) && at(k - 3) === 'new'))) found.add('network');
    else if (tok.v === 'eval' && called && (!dotted || GLOBALS.has(owner)) && !isDefinition(k + 1)) found.add('eval');
    else if (tok.v === 'Function' && called && (!dotted || GLOBALS.has(owner)) && tokens[k + 2]?.t === 'str') found.add('eval');
    else if (tok.v === 'vault' && (at(k + 1) === '.' || at(k + 1) === '?.') && VAULT_CALLS.has(at(k + 2))) found.add('vault');
    else if (tok.v === 'files' && owner === 'api' && at(k + 1) === '.') found.add('folders');
  }
  return found;
}

// A whole line that is only an inline source map: nothing that could be code may share it.
const SOURCE_MAP = /^[ \t]*(?:\/\/[#@] sourceMappingURL=data:[A-Za-z0-9+/=;,:.-]*|\/\*[#@] sourceMappingURL=data:[A-Za-z0-9+/=;,:.-]* ?\*\/)[ \t\r]*$/;

/** Without the inline source map, which is not code that runs. */
export const stripSourceMap = (text) => text.split('\n').filter((line) => !SOURCE_MAP.test(line)).join('\n');

/** Whether most of a script sits in very long lines, as a minifier leaves it. */
export function isMinified(text) {
  const code = stripSourceMap(text);
  if (code.length < 2000) return false;
  const long = code.split('\n').reduce((n, line) => n + (line.length > 1000 ? line.length : 0), 0);
  return long > code.length / 2;
}
