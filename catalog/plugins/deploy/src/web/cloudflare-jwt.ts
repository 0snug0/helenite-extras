// Checks the token Cloudflare Access puts on a request it let through (the `Cf-Access-Jwt-Assertion` header). Without this,
// anyone who reaches the Worker around Access could name any email. The rules are Cloudflare's:
// https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

export interface Expected {
  /** `https://<team>.cloudflareaccess.com` */
  team: string;
  /** The tag of the app's own Access application. */
  aud: string;
}

interface Jwk { kid?: string; kty?: string; alg?: string; n?: string; e?: string }
const cached = new Map<string, { at: number; keys: Jwk[] }>();
/** Access changes its keys about every six weeks and signs with an old one for a week after. */
const FRESH_MS = 60 * 60_000;
/** A token that names an unknown key has them read again, but not more often than this. */
const AGAIN_MS = 60_000;

async function keyOf(team: string, kid: string, now: number): Promise<Jwk | undefined> {
  const have = cached.get(team);
  const found = have?.keys.find((k) => k.kid === kid);
  const age = have ? now - have.at : Infinity;
  if (age < (found ? FRESH_MS : AGAIN_MS)) return found;
  const res = await fetch(`${team}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`The sign-in keys could not be read (${res.status}).`);
  const { keys } = (await res.json()) as { keys?: Jwk[] };
  if (!Array.isArray(keys)) throw new Error('The sign-in keys could not be read.');
  cached.set(team, { at: now, keys });
  return keys.find((k) => k.kid === kid);
}

/** For tests: forgets the keys. */
export const forgetKeys = (): void => cached.clear();

function bytes(part: string): Uint8Array<ArrayBuffer> {
  if (!/^[\w-]+$/.test(part)) throw new Error('not base64url');
  return Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}
const json = (part: string): any => JSON.parse(new TextDecoder().decode(bytes(part)));

/** The email of the person Access let in, in lower case; null for anything it did not sign for this app, now. */
export async function signedInEmail(token: string | null, want: Expected, now = Date.now()): Promise<string | null> {
  if (!want.team || !want.aud) return null;
  const parts = token?.split('.') ?? [];
  if (parts.length !== 3) return null;
  let header: any;
  let claims: any;
  let signature: Uint8Array<ArrayBuffer>;
  try {
    [header, claims, signature] = [json(parts[0]!), json(parts[1]!), bytes(parts[2]!)];
  } catch {
    return null;
  }
  // The token does not choose how it is checked.
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims || typeof claims !== 'object') return null;
  const jwk = await keyOf(want.team, header.kid, now);
  if (!jwk || jwk.kty !== 'RSA') return null;
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`)))) return null;
  const seconds = now / 1000;
  const forUs = Array.isArray(claims.aud) ? claims.aud.includes(want.aud) : claims.aud === want.aud;
  if (claims.iss !== want.team || !forUs) return null;
  if (typeof claims.exp !== 'number' || claims.exp <= seconds) return null;
  if (typeof claims.nbf !== 'number' || claims.nbf > seconds) return null;
  return typeof claims.email === 'string' && claims.email ? claims.email.toLowerCase() : null;
}
