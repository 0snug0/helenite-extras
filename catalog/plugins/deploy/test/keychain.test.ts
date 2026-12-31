// The Google client's secret in the Mac's keychain, against a stand-in for `security`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { keychain } from '../src/keychain';

const ID = '4821-abc.apps.googleusercontent.com';
const SECRET = 'GOCSPX-very_secret-value';
const env = { ...process.env };
let file: string;
const now = () => JSON.parse(fs.readFileSync(file, 'utf8'));

beforeEach(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-'));
  fs.symlinkSync(fileURLToPath(new URL('./fake-security.mjs', import.meta.url)), path.join(dir, 'security'));
  file = path.join(dir, 'keychain.json');
  fs.writeFileSync(file, JSON.stringify({ calls: [], items: {} }));
  Object.assign(process.env, { PATH: `${dir}:${path.dirname(process.execPath)}:/usr/bin:/bin`, FAKE_KEYCHAIN: file });
});
afterEach(() => {
  process.env = { ...env };
});

it('keeps it for one client, and never on a command line', async () => {
  const k = keychain('darwin');
  expect(await k.get(ID)).toBeNull();
  await k.set(ID, SECRET);
  expect(await k.get(ID)).toBe(SECRET);
  expect(await k.get(`other-${ID}`)).toBeNull();
  expect(now().calls.join('\n')).not.toContain(SECRET);
});

it('refuses what `security` could read as something else', async () => {
  for (const bad of ['short', `${SECRET}" x`, `${SECRET}\ndelete-keychain`, `${SECRET}$`, '']) await expect(keychain('darwin').set(ID, bad)).rejects.toThrow('not a client secret');
  await expect(keychain('darwin').set('a" -w "b.apps.googleusercontent.com', SECRET)).rejects.toThrow('ends in');
  expect(now().calls).toEqual([]);
});

it('says so when the keychain is locked, without the secret', async () => {
  fs.writeFileSync(file, JSON.stringify({ calls: [], items: {}, locked: true }));
  const e = await keychain('darwin').set(ID, SECRET).then(() => null, (x) => x);
  expect(e.message).toContain('did not take');
  expect(`${e.message}${e.stack}`).not.toContain(SECRET);
});

it('keeps it in memory on another system, and asks nothing of `security`', async () => {
  const k = keychain('linux');
  await k.set(ID, SECRET);
  expect(await k.get(ID)).toBe(SECRET);
  expect(await keychain('linux').get(ID)).toBeNull();
  expect(now().calls).toEqual([]);
});
