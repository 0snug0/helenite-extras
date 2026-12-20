// The hook client waits for the user as long as the CLI lets the hook run, and gives up at once when Helenite is closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const CLIENT = join(here, '..', 'bin', 'hook-client.mjs');
const SHORT_FETCH = join(here, 'fixtures', 'short-fetch.mjs');

const listen = (server) => new Promise((done) => server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)));

function run(url, input = '{"session_id":"s"}', event = 'PermissionRequest', more = {}) {
  const t0 = Date.now();
  const child = spawn(process.execPath, ['--import', SHORT_FETCH, CLIENT, event], {
    env: { ...process.env, HELENITE_HOOK_URL: url, HELENITE_HOOK_TOKEN: 'tok', HELENITE_SESSION_ID: 's1', HELENITE_TAB: 't1', ...more },
  });
  let out = '', err = '';
  child.stdout.on('data', (c) => (out += c));
  child.stderr.on('data', (c) => (err += c));
  child.stdin.end(input);
  return new Promise((done) => child.on('close', (code) => done({ out, err, code, ms: Date.now() - t0 })));
}

test('waits for an answer past the limit of node\'s own fetch, and prints it', async () => {
  let seen, gone = false;
  const answer = '{"hookSpecificOutput":{"decision":{"behavior":"allow","message":"déjà"}}}';
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    seen = { url: req.url, method: req.method, headers: req.headers, body };
    res.on('close', () => { gone ||= !res.writableFinished; });
    // undici's timers are coarse (a second or so), hence well past the half second.
    setTimeout(() => res.writeHead(200, { 'content-type': 'application/json' }).end(answer), 3500);
  });
  try {
    const r = await run(await listen(server), '{"session_id":"é"}');
    assert.equal(gone, false, 'the client hung up before it was answered');
    assert.equal(r.out, answer);
    assert.equal(r.code, 0);
    assert.equal(seen.url, '/hook/PermissionRequest');
    assert.equal(seen.method, 'POST');
    assert.equal(seen.body, '{"session_id":"é"}');
    assert.equal(seen.headers['x-helenite-token'], 'tok');
    assert.equal(seen.headers['x-helenite-session'], 's1');
    assert.equal(seen.headers['x-helenite-tab'], 't1');
  } finally { server.closeAllConnections(); server.close(); }
});

test('gives up at once, saying why, when nothing listens, and never fails the CLI', async () => {
  const server = createServer();
  const url = await listen(server);
  await new Promise((done) => server.close(done));
  const r = await run(url);
  assert.equal(r.code, 0);
  assert.equal(r.out, '');
  assert.match(r.err, /^helenite-hook: .*ECONNREFUSED/);
  assert.ok(r.ms < 5000, `took ${r.ms} ms`);
});

test('a connection cut before the answer prints nothing, so the CLI goes on asking', async () => {
  const server = createServer((req) => { req.resume().on('end', () => req.socket.destroy()); });
  try {
    const r = await run(await listen(server));
    assert.equal(r.code, 0);
    assert.equal(r.out, '');
    assert.match(r.err, /^helenite-hook: /);
  } finally { server.close(); }
});

test('a reply cut halfway is not printed', async () => {
  const server = createServer((req, res) => { req.resume().on('end', () => { res.writeHead(200, { 'content-length': '100' }); res.write('{"hook', () => res.destroy()); }); });
  try {
    const r = await run(await listen(server));
    assert.equal(r.out, '');
    assert.equal(r.code, 0);
  } finally { server.close(); }
});

test('an event that asks the user nothing gives up on an app that hangs; one that asks does not', async () => {
  const server = createServer((req, res) => { req.resume(); setTimeout(() => res.end('{"late":1}'), 1500); });
  const url = await listen(server);
  const quick = { HELENITE_HOOK_QUICK_MS: '300' };
  try {
    const tool = (tool_name) => JSON.stringify({ tool_name });
    for (const [event, input] of [['PostToolUse', tool('Bash')], ['Stop', '{}'], ['UserPromptSubmit', '{}'], ['PreToolUse', tool('Write')]]) {
      const r = await run(url, input, event, quick);
      assert.equal(r.out, '', event);
      assert.equal(r.code, 0);
      assert.match(r.err, /no reply to \w+ in 300 ms/);
    }
    for (const [event, input] of [['PermissionRequest', tool('Bash')], ['PreToolUse', tool('AskUserQuestion')], ['PreToolUse', tool('ExitPlanMode')]]) {
      assert.equal((await run(url, input, event, quick)).out, '{"late":1}', event);
    }
  } finally { server.closeAllConnections(); server.close(); }
});
