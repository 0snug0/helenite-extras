// The keys to a database at a host: one for each person or device. A key itself is shown or handed to Helenite once and
// kept nowhere here; what is kept is its fingerprint.
import { createHash, randomBytes } from 'node:crypto';
import type { HostId } from './helenite';

export interface Holder {
  name: string;
  sha256: string;
  /** The Mac that moved it. */
  owner: boolean;
  at: number;
}

/** A Worker's secret holds 5 KB. */
export const MAX_KEYS = 30;
export const MAX_NAME = 40;

export const newKey = (): string => randomBytes(32).toString('base64url');
export const fingerprint = (key: string): string => createHash('sha256').update(key).digest('hex');
export const holder = (name: string, key: string, owner = false): Holder => ({ name, sha256: fingerprint(key), owner, at: Date.now() });

/** What the gateway is told. Only plain characters, as it travels through settings files. */
export const keyList = (holders: Holder[]): string =>
  JSON.stringify(holders.map(({ name, sha256, owner }) => ({ name, sha256, owner }))).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** What is wrong with a new name, or null. */
export function nameWrong(name: string, have: Holder[]): string | null {
  if (!name.trim()) return 'Give a name.';
  if (name.trim().length > MAX_NAME) return `A name has at most ${MAX_NAME} characters.`;
  if (have.some((h) => h.name.toLowerCase() === name.trim().toLowerCase())) return `${name.trim()} is on the list already. Give each device its own name.`;
  if (have.length >= MAX_KEYS) return `At most ${MAX_KEYS} people and devices can use one database.`;
  return null;
}

export interface Code { app: string; address: string; host: HostId; name: string; key: string }
const PREFIX = 'helenite-db:';

export const codeOf = (c: Code): string => PREFIX + Buffer.from(JSON.stringify({ a: c.app, u: c.address, h: c.host, n: c.name, k: c.key })).toString('base64url');

export function readCode(text: string): Code {
  const said = new Error('This is not a code for a database. Paste all of it, from “helenite-db:” on.');
  const code = text.replace(/\s+/g, '');
  if (!code.startsWith(PREFIX)) throw said;
  let c: any;
  try {
    c = JSON.parse(Buffer.from(code.slice(PREFIX.length), 'base64url').toString('utf8'));
  } catch {
    throw said;
  }
  if (![c?.a, c?.u, c?.n, c?.k].every((v) => typeof v === 'string' && v) || !['cloudflare', 'supabase'].includes(c.h) || !/^https:\/\//.test(c.u)) throw said;
  return { app: c.a, address: c.u, host: c.h, name: c.n, key: c.k };
}
