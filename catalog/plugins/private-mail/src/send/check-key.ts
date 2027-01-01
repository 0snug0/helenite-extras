// Asks Resend whether a key that was just pasted is good. The window's own `fetch` cannot read what another site answers, so
// this goes through Node. The key is sent to Resend only, and is in no message.
import https from 'node:https';
import { API, type ResendAnswer } from './resend';

type Ask = (url: string, headers: Record<string, string>) => Promise<ResendAnswer>;

const ask: Ask = (url, headers) =>
  new Promise((resolve, reject) => {
    const failed = () => reject(new Error('Resend did not answer. Check your connection and try again.'));
    const req = https.get(url, { headers: { 'user-agent': 'Helenite-Private-Mail/0.1', ...headers }, timeout: 20_000 }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (p: Buffer) => parts.push(p));
      res.on('error', failed);
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', failed);
  });

/** Throws a sentence to show when the key is refused. */
export async function checkKey(key: string, request: Ask = ask): Promise<void> {
  if (!/^re_[\x21-\x7e]+$/.test(key)) throw new Error('That is not a Resend key: those start with “re_”.');
  const { status, text } = await request(`${API}/domains`, { authorization: `Bearer ${key}` });
  if (status === 200) return;
  let said: { name?: string; message?: string } = {};
  try {
    said = JSON.parse(text) ?? {};
  } catch {
    // Said below.
  }
  // A key that may only send cannot list domains. It is the better one to have here.
  if (said.name === 'restricted_api_key' && status === 401) return;
  throw new Error(said.message ? `Resend refused the key: ${said.message}` : `Resend answered ${status}. Try again in a minute.`);
}
