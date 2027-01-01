// A Helenite address for the web shim's tests: the page around a sealed frame, answering `db.state` and `db.batch` through
// the gateway itself, over Node's SQLite. Several browsers can have the same app open.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { framed, webApi } from '../packages/create-helenite/templates/web/src/web/web.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const skip = !existsSync(join(root, 'node_modules/esbuild')) && 'run pnpm install';

/** TypeScript of this repository as a module, for a test that Node runs. */
export async function load(code) {
  const { build } = await import('esbuild');
  const out = await build({ stdin: { contents: code, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
}

/** An app online, with the tables `migrations` (a list of SQL files' texts) make. */
export async function online(migrations, app = 'app') {
  const { check, d1, d1Store, serveCaller, tokenize, VISITOR_OPS } = await load("export * from './packages/db-gateway/src'; export { d1 } from './packages/db-gateway/testing/sqlite';");
  const store = d1Store(d1());
  await store.clear();
  for (const [i, sql] of migrations.entries()) {
    const ends = [...tokenize(sql).filter((t) => t.kind === 'op' && t.text === ';').map((t) => t.start), sql.length];
    const statements = ends.map((end, n) => sql.slice(n ? ends[n - 1] + 1 : 0, end)).filter((s) => tokenize(s).length).map((s) => check(s, { migration: true }));
    await store.migrate({ number: i + 1, name: `${i + 1}.sql`, hash: String(i) }, statements);
  }
  await store.setPhase('open');
  const gateway = async (op, args, who) => {
    const req = new Request('https://eric.example/app/_relay/db', { method: 'POST', body: JSON.stringify({ v: 1, op, args }) });
    return (await serveCaller(req, { app, store }, { you: { name: who?.email ?? '', owner: who?.owner === true }, ops: VISITOR_OPS })).json();
  };

  /**
   * One browser with the app open. `net` is what its next calls meet: `up`, `offline` and `lost` as the page around the
   * frame says them, `kept` for an answer that gets lost after the database did its work, `silent` for no answer at all,
   * or `{ code, message }` for a refusal of the relay.
   */
  async function browser({ who = { email: 'ana@example.com', owner: false }, document = plainDocument() } = {}) {
    const heard = {};
    const on = (type, cb) => (heard[type] ??= []).push(cb);
    const b = {
      document,
      net: 'up',
      /** What the next calls meet instead, one each. */
      once: [],
      /** What reached the relay of `api.db.request`. */
      asked: [],
      /** Every message from the app, `calls` only those about the database. */
      sent: [],
      calls: () => b.sent.filter((m) => m.method?.startsWith('db.')).map((m) => m.method),
      fire: (type, event = {}) => (heard[type] ?? []).forEach((cb) => cb(event)),
    };
    const say = (m) => b.fire('message', { source: parent, data: { helenite: 1, ...m } });
    async function answer({ method, args }) {
      if (method === 'visitor') return { ok: true, value: who };
      const net = b.once.shift() ?? b.net;
      const refused = (code, message = code) => ({ ok: false, error: { code, message } });
      if (net === 'silent') return new Promise(() => {});
      if (net === 'offline' || net === 'lost') return refused(net);
      if (typeof net === 'object') return refused(net.code, net.message);
      if (method === 'request') {
        b.asked.push(args[0]);
        return net === 'kept' ? refused('lost') : { ok: true, value: { id: args[0].id } };
      }
      const got = await gateway(method.slice(3), args[0], who);
      return net === 'kept' ? refused('lost') : got;
    }
    const parent = {
      postMessage(m) {
        b.sent.push(structuredClone(m));
        if (m.type === 'hello') say({ type: 'init', base: 'https://eric.example/app/', path: '?tab=a' });
        if (m.type === 'call') void answer(m).then((got) => say({ type: 'result', id: m.id, ...got }));
      },
    };
    const win = { parent, origin: 'null', document, setTimeout: (...a) => setTimeout(...a), clearTimeout: (t) => clearTimeout(t), addEventListener: on, location: new URL('https://eric.example/app/_relay/f/t/') };
    if (document.plain) document.addEventListener = on;
    b.api = webApi({ win, config: { id: app, pages: [] }, base: '/app/_relay/f/t/', page: await framed(win, '') });
    return b;
  }
  return { store, browser };
}

/** Enough of a document for the strip to be put up and read. */
function plainDocument() {
  const el = () => ({
    dataset: {}, children: [], listeners: {}, scrollTop: 0, scrollLeft: 0,
    setAttribute() {}, addEventListener(type, cb) { this.listeners[type] = cb; },
    append(...c) { this.children.push(...c); }, prepend(c) { this.children.unshift(c); c.parent = this; }, replaceChildren(...c) { this.children = c; },
    remove() { this.parent.children = this.parent.children.filter((c) => c !== this); },
  });
  return { plain: true, title: 'App', visibilityState: 'visible', body: el(), scrollingElement: el(), createElement: el, getElementById: el };
}
/** The strip's sentence and its button, or null. */
export function stripOf(document) {
  const [strip] = document.body.children;
  if (!strip) return null;
  const [text, button] = strip.children;
  return { text: text.textContent, button: button?.children[0].textContent ?? null, press: () => button.listeners.click() };
}
