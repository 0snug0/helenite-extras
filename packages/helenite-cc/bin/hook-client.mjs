#!/usr/bin/env node
// `node hook-client.mjs <EventName>`: reads the hook JSON on stdin, POSTs it to the Helenite bridge
// (HELENITE_HOOK_URL), prints the reply. Fails open: a closed app never blocks the CLI.
import { request } from 'node:http';

const event = process.argv[2] || 'unknown';
const url = process.env.HELENITE_HOOK_URL;
const token = process.env.HELENITE_HOOK_TOKEN;

/**
 * The reply's body. Not fetch: it gives up on a reply after 300 s, and a question waits for the user far longer. No
 * timeout here: the CLI's per-hook `timeout` bounds us. With nothing listening the connection is refused at once.
 */
const post = (to, headers, body) => new Promise((resolve, reject) => {
  const req = request(to, { method: 'POST', headers: { ...headers, 'content-length': Buffer.byteLength(body) } }, (res) => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', (c) => (text += c));
    res.on('end', () => resolve(text));
    res.on('error', reject);
  });
  req.on('error', reject);
  req.end(body);
});

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', async () => {
  if (!url) process.exit(0);
  try {
    const body = await post(`${url}/hook/${encodeURIComponent(event)}`, {
      'content-type': 'application/json',
      'x-helenite-token': token ?? '',
      'x-helenite-session': process.env.HELENITE_SESSION_ID ?? '',
      'x-helenite-tab': process.env.HELENITE_TAB ?? '',
    }, input || '{}');
    if (body && body !== '{}') process.stdout.write(body);
  } catch (e) {
    process.stderr.write(`helenite-hook: ${e.message}\n`);
  }
  process.exit(0);
});
