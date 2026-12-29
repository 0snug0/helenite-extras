// Asks Cloudflare which accounts a token that was just pasted can see. The window's own `fetch` cannot read what another
// site answers, so this goes through Node. The token is sent to Cloudflare only, and is in no message.
import https from 'node:https';
import { API } from './token';

type Ask = (url: string, headers: Record<string, string>) => Promise<{ status: number; text: string }>;

const ask: Ask = (url, headers) =>
  new Promise((resolve, reject) => {
    const failed = () => reject(new Error('Cloudflare did not answer. Check your connection and try again.'));
    const req = https.get(url, { headers: { 'user-agent': 'Helenite-Bases/0.1', ...headers }, timeout: 20_000 }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (p: Buffer) => parts.push(p));
      res.on('error', failed);
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', failed);
  });

export async function accountsOf(token: string, request: Ask = ask): Promise<{ id: string; name: string }[]> {
  if (!/^[\x21-\x7e]+$/.test(token)) throw new Error('That is not a token: it has spaces or other characters in it.');
  const res = await request(`${API}/accounts`, { authorization: `Bearer ${token}` });
  let said: any = null;
  try {
    said = JSON.parse(res.text);
  } catch {}
  if (res.status !== 200 || !said?.success) {
    throw new Error(said?.errors?.[0]?.message ? `Cloudflare refused the token: ${said.errors[0].message}` : `Cloudflare answered ${res.status}. Try again in a minute.`);
  }
  return (said.result ?? []).map((a: any) => ({ id: String(a.id), name: String(a.name) }));
}
