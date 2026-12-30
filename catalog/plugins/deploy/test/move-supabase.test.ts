// The gateway as an Edge Function in Supabase's own runtime, on the Postgres its image has, filled and compared by the
// steps of a move. Run with: pnpm test:supabase-db
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { keyList } from '../src/db/keys';
import type { Hosted } from '../src/db/host';
import { schemaOf } from '../src/web/db-pg-store';
import { APP } from './db-stage';
import { FakeHost, stage } from './move-stage';
import { realGateway } from './move-real';

const { STACK_URL: URL_, STACK_KEY: KEY, STACK_DIR: DIR } = process.env;
const NAME = 'helenite-reading-list';
let code = '';
/** Online the list is a secret, which can change while the function runs. Here it is read once, so it goes in the code. */
const setKeys = (h: Pick<Hosted, 'keys'>) => {
  const list = Buffer.from(keyList(h.keys)).toString('base64');
  fs.writeFileSync(path.join(DIR!, 'supabase/functions', NAME, 'index.ts'), `const Deno = { env: { get: (n) => (n === "HELENITE_READING_LIST_KEYS" ? ${JSON.stringify(list)} : globalThis.Deno.env.get(n)) }, serve: globalThis.Deno.serve };\n${code}`);
};

describe.skipIf(!URL_)('a database in Supabase’s runtime', () => {
  beforeAll(() => {
    code = fs.readFileSync(path.join(DIR!, 'supabase/functions', NAME, 'index.ts'), 'utf8');
  });
  realGateway(() => ({ address: `${URL_}/functions/v1/${NAME}`, setKeys }), 'supabase', stage, FakeHost);

  it('keeps its tables out of the project’s web API, for the key every page carries', async () => {
    for (const table of ['books', 'ratings', '_helenite_state']) {
      for (const schema of [schemaOf(APP), 'public']) {
        const res = await fetch(`${URL_}/rest/v1/${table}?select=*&limit=1`, { headers: { apikey: KEY!, 'accept-profile': schema } });
        expect([table, schema, res.status >= 400 && res.status < 500]).toEqual([table, schema, true]);
      }
    }
  });
});
