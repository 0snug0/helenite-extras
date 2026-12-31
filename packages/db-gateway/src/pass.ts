// A pass: Helenite says who a visitor is to a gateway in the user's own account. Helenite signs it with a private key, and
// the gateway knows only the public ones, so neither holds a secret of the other. It is a compact JWS (RFC 7515) with one
// fixed algorithm, ES256 (RFC 7518), which Workers, Node and Deno all have in Web Crypto.

export interface Pass {
  /** The app's id. */
  app: string;
  /** The visitor's email, in lower case. */
  email: string;
  owner: boolean;
  /** The address of the gateway it is for, exactly as that gateway is told its own. */
  gateway: string;
}
/** A public key (a JWK) and its id. */
export interface PassKey { kid: string; kty: string; crv: string; x: string; y: string }
/** The private half, only ever at Helenite. */
export interface PassSigner extends PassKey { d: string }
export interface PassWant { app: string; gateway: string; keys: readonly PassKey[] }

/** How long a pass counts. */
export const PASS_MS = 5 * 60_000;
/** How far the clocks of the one who signs and the one who checks may be apart, for a pass that ends too late. */
const SKEW_MS = 60_000;
const MAX_LENGTH = 4096;
const TYPE = 'helenite-pass+jwt';
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGNING = { name: 'ECDSA', hash: 'SHA-256' };

const text = new TextEncoder();
const encode = (b: Uint8Array): string => btoa(Array.from(b, (n) => String.fromCharCode(n)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function decode(part: string): Uint8Array<ArrayBuffer> {
  const out = Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  // The last character can carry bits that count for nothing: one spelling only, so that no changed pass is accepted.
  if (encode(out) !== part) throw new Error('not base64url');
  return out;
}
const pack = (value: unknown): string => encode(text.encode(JSON.stringify(value)));
const unpack = (part: string): any => JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(decode(part)));
/** Only the public parts, whatever else the key carries. */
const publicJwk = ({ kty, crv, x, y }: PassKey) => ({ kty, crv, x, y });

/** A new pair: the signer stays at Helenite, `key` goes to the gateways. */
export async function newPassKey(kid: string): Promise<{ signer: PassSigner; key: PassKey }> {
  const pair = (await crypto.subtle.generateKey(CURVE, true, ['sign', 'verify'])) as CryptoKeyPair;
  const { kty, crv, x, y, d } = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  const key: PassKey = { kid, kty: kty!, crv: crv!, x: x!, y: y! };
  return { signer: { ...key, d: d! }, key };
}

/** Signs a pass that counts for five minutes from `now`. */
export async function signPass(pass: Pass, signer: PassSigner, now = Date.now()): Promise<string> {
  const { app, gateway } = pass;
  const email = pass.email.trim().toLowerCase();
  if (!app || !gateway || !email || !signer.kid) throw new Error('A pass names an app, a gateway, an email and a key.');
  const seconds = Math.floor(now / 1000);
  const said = `${pack({ alg: 'ES256', typ: TYPE, kid: signer.kid })}.${pack({ aud: gateway, app, email, owner: pass.owner === true, iat: seconds, exp: seconds + PASS_MS / 1000 })}`;
  const key = await crypto.subtle.importKey('jwk', { ...publicJwk(signer), d: signer.d }, CURVE, false, ['sign']);
  return `${said}.${encode(new Uint8Array(await crypto.subtle.sign(SIGNING, key, text.encode(said))))}`;
}

/** What a pass says; null for anything not signed by one of the keys, for this app at this gateway, now. */
export async function checkPass(token: string | null | undefined, want: PassWant, now = Date.now()): Promise<Pass | null> {
  if (!token || token.length > MAX_LENGTH || !want.app || !want.gateway) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = unpack(parts[0]!);
    // The pass does not choose how it is checked, and one that asks for more than this knows (`crit`) is refused.
    if (header?.alg !== 'ES256' || header.typ !== TYPE || typeof header.kid !== 'string' || 'crit' in header) return null;
    const jwk = want.keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', publicJwk(jwk), CURVE, false, ['verify']);
    if (!(await crypto.subtle.verify(SIGNING, key, decode(parts[2]!), text.encode(`${parts[0]}.${parts[1]}`)))) return null;
    const { aud, app, email, owner, exp } = unpack(parts[1]!) ?? {};
    if (aud !== want.gateway || app !== want.app) return null;
    if (typeof exp !== 'number' || exp * 1000 <= now || exp * 1000 > now + PASS_MS + SKEW_MS) return null;
    return typeof email === 'string' && email ? { app, email, owner: owner === true, gateway: aud } : null;
  } catch {
    return null;
  }
}
