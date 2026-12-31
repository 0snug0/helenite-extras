// A gateway to test a store with, on the tables of the sample app Reading List.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, type Store } from '../src';

export const APP = 'reading-list';
export const SAMPLE = fileURLToPath(new URL('./reading-list', import.meta.url));
export const AT = '2026-12-30T09:00:00.000Z';

export const sha = (key: string) => createHash('sha256').update(key).digest('hex');
export const newKey = () => randomBytes(32).toString('base64url');
export const migrations = () => fs.readdirSync(path.join(SAMPLE, 'migrations')).sort().map((name) => {
  const sql = fs.readFileSync(path.join(SAMPLE, 'migrations', name), 'utf8');
  // Enough for these files: no `;` in a text or a comment.
  return { number: Number(name.slice(0, 4)), name, hash: sha(sql), statements: sql.split(';').map((s) => s.trim()).filter(Boolean) };
});

export class Gateway {
  owner = newKey();
  friend = newKey();
  now = Date.now();
  keys = JSON.stringify([{ name: 'This Mac', sha256: sha(this.owner), owner: true }, { name: 'Ana', sha256: sha(this.friend), owner: false }]);
  constructor(readonly store: Store) {}
  fetch(init: RequestInit): Promise<Response> {
    return serve(new Request('https://gateway.example/', init), { app: APP, keys: this.keys, store: this.store, now: () => this.now });
  }
  async raw(op: string, args: unknown = {}, key: string | null = this.owner, headers: Record<string, string> = {}): Promise<{ status: number; body: any }> {
    const res = await this.fetch({ method: 'POST', headers: { ...(key ? { 'x-helenite-key': key } : {}), ...headers }, body: JSON.stringify({ v: 1, op, args }) });
    return { status: res.status, body: await res.json() };
  }
  async call(op: string, args: unknown = {}, key: string = this.owner): Promise<any> {
    const { body } = await this.raw(op, args, key);
    if (!body.ok) throw Object.assign(new Error(body.error.message), { code: body.error.code });
    return body.value;
  }
  one = async (sql: string, values: unknown[] = [], tables: string[] = [], key = this.friend) => (await this.call('batch', { statements: [[sql, values]], tables }, key)).results[0];
  async ready(): Promise<this> {
    await this.call('phase', { to: 'loading' });
    for (const m of migrations()) await this.call('migrate', m);
    await this.call('phase', { to: 'open' });
    return this;
  }
}
