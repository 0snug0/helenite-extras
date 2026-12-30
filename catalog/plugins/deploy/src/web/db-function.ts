// The Edge Function in front of an app's schema in Supabase. Supabase gives it the project's own way into Postgres; what
// comes in is checked here, as the function is deployed without Supabase's check of a token.
import postgres from 'npm:postgres@3.4.7';
import { serve } from '@helenite/db-gateway';
import { pgStore, type Pg } from './db-pg-store';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };
/** Written in front of the code when it is put online for one app (src/db/supabase.ts). */
declare const HELENITE_APP: string;
declare const HELENITE_KEYS: string;

const number = (oid: number) => ({ to: oid, from: [oid], serialize: String, parse: Number });
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 2, idle_timeout: 20, prepare: false, onnotice: () => {}, types: { int8: number(20), numeric: number(1700) } as any });
const pg: Pg = (work) =>
  sql.begin((tx: any) => work({
    query: async (text, values = []) => {
      const rows = await tx.unsafe(text, values);
      return { rows: [...rows], count: rows.count ?? 0 };
    },
  })) as any;
const store = pgStore(pg, HELENITE_APP);

// The list is in base64, so that a settings file cannot misread it.
const keys = () => {
  const text = Deno.env.get(HELENITE_KEYS);
  return text ? atob(text) : undefined;
};
Deno.serve((req) => serve(req, { app: HELENITE_APP, keys: keys(), store }));
