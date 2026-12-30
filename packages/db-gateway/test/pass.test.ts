// The signed pass: what is in it, and everything that is refused.
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPass, newPassKey, PASS_MS, signPass, type Pass, type PassKey, type PassSigner } from '../src';

const NOW = Date.UTC(2026, 11, 30, 9);
const PASS: Pass = { app: 'reading-list', email: 'ana@example.com', owner: false, gateway: 'https://db.example.workers.dev' };
const b64 = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString());

let signer: PassSigner;
let key: PassKey;
let other: { signer: PassSigner; key: PassKey };
let token: string;
const look = (t: string | null, o: Partial<{ app: string; gateway: string; keys: PassKey[] }> = {}, now = NOW) => checkPass(t, { app: PASS.app, gateway: PASS.gateway, keys: [key], ...o }, now);
/** Signed by the right key, whatever it says. */
async function forge(header: unknown, claims: unknown): Promise<string> {
  const said = `${b64(header)}.${b64(claims)}`;
  const { kid: _, ...jwk } = signer;
  const k = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `${said}.${Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, Buffer.from(said))).toString('base64url')}`;
}

beforeAll(async () => {
  ({ signer, key } = await newPassKey('2026-12'));
  other = await newPassKey('2027-06');
  token = await signPass(PASS, signer, NOW);
});

describe('a pass', () => {
  it('says who the visitor is, for five minutes', async () => {
    expect(await look(token)).toEqual(PASS);
    expect(await look(await signPass({ ...PASS, owner: true, email: ' Ana@Example.com ' }, signer, NOW))).toEqual({ ...PASS, owner: true });
    expect(read(token.split('.')[0]!)).toEqual({ alg: 'ES256', typ: 'helenite-pass+jwt', kid: '2026-12' });
    expect(await look(token, {}, NOW + PASS_MS - 1)).toEqual(PASS);
  });
  it('is refused once it ended', async () => {
    expect(await look(token, {}, NOW + PASS_MS)).toBeNull();
  });
  it('is refused for another app', async () => {
    expect(await look(token, { app: 'window-moisture' })).toBeNull();
  });
  it('is refused at another gateway', async () => {
    expect(await look(token, { gateway: 'https://other.example.workers.dev' })).toBeNull();
  });
  it('is refused with any one character changed', async () => {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    for (let i = 0; i < token.length; i++) {
      if (token[i] === '.') continue;
      const next = letters[(letters.indexOf(token[i]!) + 1) % 64];
      expect(await look(token.slice(0, i) + next + token.slice(i + 1)), `character ${i}`).toBeNull();
    }
  });
  it('is refused when another key signed it, also under this key’s id', async () => {
    expect(await look(await signPass(PASS, other.signer, NOW))).toBeNull();
    expect(await look(await signPass(PASS, { ...other.signer, kid: key.kid }, NOW))).toBeNull();
    expect(await look(token, { keys: [] })).toBeNull();
  });
  it('does not choose how it is checked', async () => {
    const [, claims, signature] = token.split('.');
    for (const alg of ['none', 'None', '', 'HS256', 'ES384']) {
      expect(await look(`${b64({ alg, typ: 'helenite-pass+jwt', kid: key.kid })}.${claims}.`), alg).toBeNull();
      expect(await look(`${b64({ alg, typ: 'helenite-pass+jwt', kid: key.kid })}.${claims}.${signature}`), alg).toBeNull();
      expect(await look(await forge({ alg, typ: 'helenite-pass+jwt', kid: key.kid }, read(claims!))), alg).toBeNull();
    }
  });
  it('is refused with a well signed text that is no pass', async () => {
    const header = { alg: 'ES256', typ: 'helenite-pass+jwt', kid: key.kid };
    const claims = read(token.split('.')[1]!);
    expect(await look(await forge(header, claims))).toEqual(PASS);
    for (const [h, c] of [
      [{ ...header, typ: 'JWT' }, claims], [{ ...header, crit: ['b64'] }, claims], [header, { ...claims, exp: undefined }], [header, { ...claims, exp: '9999999999' }],
      [header, { ...claims, exp: claims.exp + 3600 }], [header, { ...claims, email: '' }], [header, { ...claims, aud: [PASS.gateway] }], [header, null], [header, 'text'],
    ]) expect(await look(await forge(h, c)), JSON.stringify([h, c])).toBeNull();
    expect(await look(await forge(header, { ...claims, owner: 'yes' }))).toEqual(PASS);
    for (const t of [null, '', 'a', '..', 'a.b.c', `${token}.x`, 'x'.repeat(5000)]) expect(await look(t)).toBeNull();
  });
  it('is checked against each key of a list, so that Helenite can change keys', async () => {
    const keys = [key, other.key];
    expect(await look(token, { keys })).toEqual(PASS);
    expect(await look(await signPass(PASS, other.signer, NOW), { keys })).toEqual(PASS);
  });
  it('is not signed without a name for everything', async () => {
    for (const missing of [{ app: '' }, { gateway: '' }, { email: ' ' }]) await expect(signPass({ ...PASS, ...missing }, signer)).rejects.toThrow();
  });
});
