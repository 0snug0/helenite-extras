// A stand-in for the GitHub CLI: an executable that records what it was asked and answers as GitHub would for a user
// named "sam". It reaches nothing, so a test that submits with it can never open a pull request.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require('node:fs');
const args = process.argv.slice(2);
const state = JSON.parse(readFileSync(__dirname + '/state.json', 'utf8'));
appendFileSync(__dirname + '/calls.jsonl', JSON.stringify(args) + '\\n');
const refuse = (text) => { process.stderr.write(text + '\\n'); process.exit(1); };
const say = (text) => process.stdout.write(text + '\\n');
const [a, b] = args;
if (state.fail && args.join(' ').includes(state.fail)) refuse('HTTP 403: ' + state.fail + ' was refused');
if (a === 'api' && b === 'user') say(state.login);
else if (a === 'repo' && b === 'fork') process.stderr.write('Created fork\\n');
else if (a === 'api' && /git\\/ref\\/heads\\/main$/.test(b)) say('abc123');
else if (a === 'api' && /git\\/refs$/.test(b)) { if (state.branch) refuse('HTTP 422: Reference already exists'); say('{}'); }
else if (a === 'api' && b === '-X' && args[2] === 'PATCH') say('{}');
else if (a === 'api' && /contents\\/registry\\/[^?]+\\?ref=/.test(b)) { if (!state.listed) refuse('HTTP 404: Not Found'); say('filesha'); }
else if (a === 'api' && b === '-X' && args[2] === 'PUT') say('{}');
else if (a === 'pr' && b === 'create') { if (state.open) refuse('a pull request for branch "x" into branch "main" already exists: https://github.com/0snug0/helenite-extras/pull/7'); say('https://github.com/0snug0/helenite-extras/pull/1'); }
else refuse('fake gh: not stood in for: ' + args.join(' '));
`;

/**
 * @param {import('node:test').TestContext} t
 * @param {{ login?: string, branch?: boolean, listed?: boolean, open?: boolean, fail?: string }} [state] `branch`: the
 *   branch is there already. `listed`: the entry file is on it. `open`: its pull request is open. `fail`: a call whose
 *   arguments hold this text is refused.
 * @returns {{ path: string, calls: () => string[][] }} the command, and every call made to it so far
 */
export function fakeGh(t, state = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'fake-gh-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'gh'), SCRIPT, { mode: 0o755 });
  // The stand-in's own folder is not a module package, so its require() works.
  writeFileSync(join(dir, 'package.json'), '{}');
  writeFileSync(join(dir, 'state.json'), JSON.stringify({ login: 'sam', ...state }));
  const log = join(dir, 'calls.jsonl');
  return { path: join(dir, 'gh'), calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []) };
}
