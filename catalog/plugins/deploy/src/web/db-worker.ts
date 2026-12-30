// The Worker in front of an app's D1 database. APP is its app's id; KEYS is a secret.
import { d1Store, type D1 } from './db-d1';
import { serve } from '@helenite/db-gateway';

interface Env { DB: D1; APP: string; KEYS?: string }

export default {
  fetch: (req: Request, env: Env): Promise<Response> => serve(req, { app: env.APP, keys: env.KEYS, store: d1Store(env.DB) }),
};
