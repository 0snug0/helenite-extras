import { describe, expect, it } from 'vitest';
import { methods } from '../src/accounts';
import { accountsOf } from '../src/check-token';
import { newId } from '../src/file/base-file';
import { Cloud } from '../src/store/cloudflare';
import { D1Store } from '../src/store/d1';
import { requestUrl } from '../src/token';
import { ask, suite } from './d1-suite';
import { fakeCloudflare, refuse, sqliteRun } from './fake-d1';

suite('an online base (SQLite)', sqliteRun);

const ACCOUNT = '0123456789abcdef0123456789abcdef';
const DB = '01234567-89ab-4cde-8f01-23456789abcd';

describe('what may be asked of Cloudflare', () => {
  it('is D1 only', () => {
    expect(requestUrl({ method: 'POST', path: `/d1/database/${DB}/query` }, ACCOUNT)).toBe(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DB}/query`);
    expect(requestUrl({ method: 'GET', path: '/d1/database?name=helenite-bases' }, ACCOUNT)).toContain('/d1/database?name=');
    for (const [method, path] of [['GET', '/workers/scripts'], ['DELETE', `/d1/database/${DB}`], ['POST', `/d1/database/${DB}/query/../../../../tokens`], ['POST', '/d1/database/x/query'], ['GET', '/d1/database?name=other'], ['POST', `/d1/database/${DB}/import`]] as const) {
      expect(() => requestUrl({ method: method as 'GET', path }, ACCOUNT)).toThrow('does not ask Cloudflare');
    }
    expect(() => requestUrl({ method: 'POST', path: '/d1/database' }, '../x')).toThrow('account id');
  });

  it('carries a mark for the token, which Helenite fills in', async () => {
    const sent: any[] = [];
    await methods.request({ config: { accountId: ACCOUNT } }, { fetch: async (r) => (sent.push(r), { status: 200, text: '' }) }, { method: 'POST', path: '/d1/database', body: { name: 'x' } });
    expect(sent[0].headers.authorization).toBe('Bearer {{secret:TOKEN}}');
  });

  it('says why a pasted token does not work, without the token', async () => {
    const e = await accountsOf('abc123', async () => refuse(403, 9109, 'Invalid access token')).catch((x) => x);
    expect(e.message).toBe('Cloudflare refused the token: Invalid access token');
    await expect(accountsOf('two words')).rejects.toThrow('not a token');
  });
});

describe('when Cloudflare does not give the rows', () => {
  const at = () => {
    const fake = fakeCloudflare(sqliteRun());
    fake.made = true;
    const cloud = new Cloud(fake.send, async () => {});
    return { fake, cloud, store: new D1Store(cloud, { table: newId('b'), columns: () => [] }) };
  };
  it.each([
    [refuse(401, 10000, 'Authentication error'), 'token'],
    [refuse(403, 7403, 'The given account is not valid or is not authorized to access this service'), 'token'],
    [refuse(400, 7500, "D1_ERROR: Your account has exceeded D1's free tier daily row read limit"), 'daily'],
    [refuse(400, 7500, 'Exceeded maximum DB size.'), 'full'],
    [refuse(404, 7404, 'The database was not found'), 'gone'],
    [{ status: 502, text: '<html>' }, 'other'],
  ])('knows what is wrong: %o', async (answer, trouble) => {
    const { fake, store } = at();
    fake.fail = () => answer;
    await expect(store.read(ask())).rejects.toMatchObject({ trouble });
  });

  it('calls no answer offline, waits when it is busy, and knows the size', async () => {
    const { fake, cloud, store } = at();
    await store.create();
    fake.size = 450_000_000;
    let busy = 2;
    fake.fail = () => (busy-- > 0 ? refuse(429, 7429, 'D1 DB is overloaded. Requests queued for too long.') : null);
    expect((await store.read(ask())).rows).toEqual([]);
    expect(cloud.size).toBe(450_000_000);
    fake.fail = () => {
      throw new Error('getaddrinfo ENOTFOUND');
    };
    await expect(store.read(ask())).rejects.toMatchObject({ trouble: 'offline' });
  });

  it('takes no table or column name it did not make', async () => {
    const { cloud, fake, store } = at();
    expect(() => new D1Store(cloud, { table: 'x; DROP TABLE y', columns: () => [] })).toThrow('no table of its own');
    await store.create();
    const bad = { id: 'v = 9 --', name: 'x', type: 'text' as const, editable: true };
    await expect(store.addColumn(bad)).rejects.toThrow('no id of its own');
    await expect(store.set({ id: '1', version: 1, values: {} }, bad, 'x')).rejects.toThrow('no id of its own');
    const odd = new D1Store(cloud, { table: newId('b'), columns: () => [bad] });
    await odd.create();
    expect(fake.sent.some((r) => (r.body as any)?.sql?.includes('v = 9'))).toBe(false);
  });
});
