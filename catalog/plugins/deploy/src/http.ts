// One request as anyone on the internet would make it: no sign-in, no cookies, and a redirect is an answer, not followed.
// The window's own `fetch` cannot read what another site answers, so this goes through Node.
import http from 'node:http';
import https from 'node:https';

export interface Answer {
  status: number;
  location: string | null;
  text: string;
}
export type Ask = (url: string, headers?: Record<string, string>) => Promise<Answer>;

export const ask: Ask = (url, headers = {}) =>
  new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'user-agent': 'Helenite-Deploy/0.1', ...headers }, timeout: 20_000 }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (p: Buffer) => parts.push(p));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode ?? 0, location: res.headers.location ?? null, text: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('No answer in 20 seconds.')));
    req.on('error', reject);
  });

/** Sends JSON. A failure names only the reason, never the headers, which can hold a sign-in. */
export type Post = (url: string, headers: Record<string, string>, body: unknown) => Promise<{ status: number; text: string }>;
export const post: Post = (url, headers, body) =>
  new Promise((resolve, reject) => {
    const bytes = Buffer.from(JSON.stringify(body));
    const req = https.request(url, { method: 'POST', headers: { 'user-agent': 'Helenite-Deploy/0.1', 'content-type': 'application/json', 'content-length': bytes.length, ...headers }, timeout: 20_000 }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (p: Buffer) => parts.push(p));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('No answer in 20 seconds.')));
    req.on('error', reject);
    req.end(bytes);
  });

/** Sends a file to an upload address a provider gave, which carries its own permission. */
export function upload(url: string, bytes: Buffer): Promise<void> {
  const to = new URL(url);
  // Plain http only on this computer, where the tests stand in for the provider.
  const send = to.protocol === 'http:' && to.hostname === '127.0.0.1' ? http.request : https.request;
  return new Promise((resolve, reject) => {
    const req = send(to, { method: 'PUT', headers: { 'content-length': bytes.length, 'content-type': 'application/zip' }, timeout: 120_000 }, (res) => {
      res.resume();
      res.on('error', reject);
      res.on('end', () => (res.statusCode! < 300 ? resolve() : reject(new Error(`The upload was refused (${res.statusCode}).`))));
    });
    req.on('timeout', () => req.destroy(new Error('The upload got no answer in two minutes.')));
    req.on('error', reject);
    req.end(bytes);
  });
}
