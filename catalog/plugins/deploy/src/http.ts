// One request as anyone on the internet would make it: no sign-in, no cookies, and a redirect is an answer, not followed.
// The window's own `fetch` cannot read what another site answers, so this goes through Node.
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
