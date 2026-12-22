#!/usr/bin/env node
// `node hook-client.mjs <EventName>`: reads the hook JSON on stdin, POSTs it to the Helenite bridge
// (HELENITE_HOOK_URL), prints the reply. Fails open: a closed app never blocks the CLI.
import { request } from 'node:http';

const event = process.argv[2] || 'unknown';
const url = process.env.HELENITE_HOOK_URL;
const token = process.env.HELENITE_HOOK_TOKEN;

/** How long an event that asks the user nothing waits for Helenite: an app that hangs must not hold the CLI up. */
const QUICK_MS = Number(process.env.HELENITE_HOOK_QUICK_MS) || 20_000;

/** Whether the reply may be the user's answer. Read loosely: what cannot be read waits for as long as the CLI lets it. */
function asksUser(input) {
  if (event === 'PermissionRequest') return true;
  if (event !== 'PreToolUse') return false;
  try { return /^(AskUserQuestion|ExitPlanMode)$/.test(JSON.parse(input).tool_name); } catch { return true; }
}

/**
 * The reply's body. Not fetch: it gives up on a reply after 300 s, and a question waits for the user far longer. With no
 * `ms` the CLI's per-hook `timeout` alone bounds us. With nothing listening the connection is refused at once.
 */
const post = (to, headers, body, ms) => new Promise((resolve, reject) => {
  const req = request(to, { method: 'POST', headers: { ...headers, 'content-length': Buffer.byteLength(body) } }, (res) => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', (c) => (text += c));
    res.on('end', () => resolve(text));
    res.on('error', reject);
  });
  req.on('error', reject);
  if (ms) setTimeout(() => req.destroy(new Error(`no reply to ${event} in ${ms} ms`)), ms).unref();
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
    }, input || '{}', asksUser(input) ? 0 : QUICK_MS);
    if (body && body !== '{}') process.stdout.write(body);
  } catch (e) {
    process.stderr.write(`helenite-hook: ${e.message}\n`);
  }
  process.exit(0);
});
