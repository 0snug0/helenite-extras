// The `api` a Helenite app gets online: the web shim's (route, links, menus, notices), with notes and `store` from the
// provider's database instead of the browser.
import { parse, parseDocument } from 'yaml';
// The one web shim, shared with sites and docs made with create-helenite.
import { webApi } from '../../../../../packages/create-helenite/templates/web/src/web/web.js';
import { splitFrontmatter } from '../frontmatter';
import { isNotePath, matchesGlob, mayRead, mayWrite, normalize } from '../paths';
import type { WebConfig, WebDb, WebNote } from './db';

const fail = (code: string, message: string) => Object.assign(new Error(message), { code });

function frontmatter(text: string): Record<string, unknown> {
  try {
    const fm = parse(splitFrontmatter(text).yaml ?? '') ?? {};
    return typeof fm === 'object' && !Array.isArray(fm) ? fm : {};
  } catch {
    return {};
  }
}

/** Keys are set in place, as the desktop does: order, comments and the body are kept; null deletes a key. */
export function patchFrontmatter(text: string, patch: Record<string, unknown>): string {
  const { yaml, body } = splitFrontmatter(text);
  const doc = parseDocument(yaml ?? '');
  if (doc.errors.length) throw fail('error', 'The properties of this note are not valid YAML.');
  if (doc.contents == null) (doc as { contents: unknown }).contents = doc.createNode({});
  for (const [k, v] of Object.entries(patch ?? {})) v === null ? doc.delete(k) : doc.set(k, v);
  return `---\n${doc.toString({ lineWidth: 0 }).replace(/\n$/, '')}\n---\n${body}`;
}

/** A note's version as the desktop counts it: 16 hex digits of the SHA-256 of its bytes. */
export async function version(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

/** Notes are read again after this long: someone else may have changed one. */
const FRESH_MS = 5000;

export function onlineApi(o: { win: Window; app: string; config: WebConfig; db: WebDb; icons: (names: string[]) => Promise<Record<string, unknown>> }) {
  const { db, config } = o;
  let cache: { at: number; notes: Promise<Map<string, WebNote>> } | null = null;
  const notes = () => {
    if (!cache || Date.now() - cache.at > FRESH_MS) {
      const loading = db.notes().then((all) => new Map(all.filter((n) => mayRead(config.read, n.path)).map((n) => [n.path, n])));
      const mine = { at: Date.now(), notes: loading };
      loading.catch(() => { if (cache === mine) cache = null; });
      cache = mine;
    }
    return cache.notes;
  };
  const sorted = async () => [...(await notes()).values()].sort((a, b) => (a.path < b.path ? -1 : 1));
  const readable = (p: string) => {
    if (!isNotePath(p)) throw fail('denied', `${p} is not online: only Markdown notes are.`);
    if (!mayRead(config.read, p)) throw fail('denied', `read ${p} is outside the granted paths`);
  };
  const change = async (path: unknown, fn: (text: string | null) => string | Promise<string>) => {
    const p = normalize(path);
    if (!isNotePath(p)) throw fail('denied', `${p} cannot be written online: only Markdown notes can.`);
    if (!mayWrite(config.write, p)) throw fail('denied', `write ${p} is outside the granted paths`);
    await db.change(p, fn);
    cache = null;
  };
  const denied = async () => { throw fail('unavailable', 'Only Markdown notes are online, not other files.'); };
  const base = webApi({ win: o.win, config: { id: o.app, pages: [], settings: config.settings }, base: '/', icons: o.icons });
  return {
    ...base,
    vault: {
      async read(path: unknown, opts?: { version?: boolean }) {
        const p = normalize(path);
        readable(p);
        const text = (await notes()).get(p)?.text ?? null;
        if (opts?.version === true) return { text, version: text === null ? null : await version(text) };
        if (text === null) throw fail('error', `${p} does not exist`);
        return text;
      },
      list: async (glob: unknown) => (await sorted()).map((n) => n.path).filter((p) => matchesGlob(String(glob), p)),
      async write(path: unknown, text: unknown, opts?: { ifVersion?: string | null }) {
        await change(path, async (now) => {
          if (opts?.ifVersion !== undefined) {
            const has = now === null ? null : await version(now);
            if (has !== opts.ifVersion) throw fail('conflict', `${normalize(path)} changed since it was read: read it again`);
          }
          return String(text);
        });
        return true;
      },
      readBytes: denied,
      writeBytes: denied,
    },
    notes: {
      async query({ from, where }: { from?: string; where?: Record<string, unknown> } = {}) {
        return (await sorted())
          .filter((n) => matchesGlob(from ?? '**/*.md', n.path))
          .map((n) => ({ path: n.path, basename: n.path.split('/').pop()!.replace(/\.md$/, ''), frontmatter: frontmatter(n.text), mtime: n.mtime }))
          .filter((n) => Object.entries(where ?? {}).every(([k, v]) => n.frontmatter[k] === v));
      },
      async update(path: unknown, patch: Record<string, unknown>) {
        let after = '';
        await change(path, (now) => {
          if (now === null) throw fail('error', `${normalize(path)} does not exist`);
          return (after = patchFrontmatter(now, patch));
        });
        return frontmatter(after);
      },
    },
    store: {
      get: async (k: string) => (await db.stored())[k] ?? null,
      all: () => db.stored(),
      set: async (k: string, v: unknown) => (await db.store(k, v), true),
      delete: async (k: string) => (await db.unstore(k), true),
    },
  };
}
