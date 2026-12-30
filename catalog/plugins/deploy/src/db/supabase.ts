// An app's database in Supabase: a schema of its own in the project's Postgres, and an Edge Function in front of it.
import script from 'page:db-function.js';
import { createProject, deleteFunction, deployFunction, functions, projects, publishableKey, region, setSecret, sql, unsetSecret } from '../providers/supabase-tool';
import type { DataProvider } from '../providers/parts';
import type { Services } from '../services';
import { ToolError } from '../run';
import { schemaOf } from '../web/db-pg-store';
import { taken, type DbHost, type Hosted } from './host';
import { keyList } from './keys';

const dash = (ref: string) => `https://supabase.com/dashboard/project/${ref}`;
/** Functions of one project share its secrets. */
const secretOf = (h: Hosted) => `${schemaOf(h.app).toUpperCase()}_KEYS`;
const codeOf = (h: Hosted) => `const HELENITE_APP = ${JSON.stringify(h.app)};\nconst HELENITE_KEYS = ${JSON.stringify(secretOf(h))};\n${script}`;
const n = (x: number) => x.toLocaleString('en');
export const FRESH = ' new';

/** `base`: the provider that puts apps' pages online with Supabase, for whether its tool is ready. */
export function supabaseDb(base: Pick<DataProvider, 'state' | 'newProject'>, services: Pick<Services, 'ask' | 'sleep'>, host = (ref: string) => `https://${ref}.supabase.co`): DbHost {
  async function awake(h: Hosted, step: (text: string) => void): Promise<void> {
    for (let tries = 0; ; tries++) {
      const now = (await projects()).find((p) => p.id === h.project);
      if (!now) throw new ToolError(`The project ${h.place} is not in your Supabase account any more.`);
      if (!now.status || now.status === 'ACTIVE_HEALTHY') return;
      if (/^(INACTIVE|PAUSING|PAUSE_FAILED)$/.test(now.status)) throw new ToolError(`The Supabase project ${now.name} is paused. Resume it at ${dash(h.project)}, then try again.`);
      if (tries >= 60) throw new ToolError(`The Supabase project ${now.name} is not ready yet. Try again in a few minutes.`);
      step('Waiting for the project to start…');
      await services.sleep(5_000);
    }
  }
  return {
    id: 'supabase',
    name: 'Supabase',
    state: () => base.state(),
    place: { label: 'Project', hint: 'One project can hold the databases of many apps', fresh: 'New project' },
    places: async () => (await projects()).map(({ id, name }) => ({ id, name })),
    free: 'Free: 500 MB, and two active projects. No backups. Paid from $25 a month, which never pauses.',
    warning: (app) => `A free Supabase project pauses after a week with little use. ${app} then shows its last copy until you press Resume project.`,
    costs: (_written, bytes) => [
      { key: 'Now', value: '$0 on the free plan' },
      { key: 'Free limits', value: '500 MB, two active projects, 500,000 calls a month and 5 GB sent' },
      { key: 'This move', value: `About ${Math.max(1, Math.ceil(bytes / 1024 / 1024))} MB of the 500 MB` },
      { key: 'Past the limits', value: 'Supabase asks you to upgrade, from $25 a month. On a paid plan each project adds to your bill' },
    ],
    tooMuch: (_written, bytes) => (bytes > 500_000_000 ? `This database is ${n(Math.round(bytes / 1e6))} MB, and the free plan holds 500 MB. The move works only on a paid plan.` : null),
    written: (tables) => tables.reduce((sum, t) => sum + t.rows, 0),
    creates: (name, project) => [
      ...(project ? [] : [`The Supabase project ${name}, in ${region().name}. It cannot be moved later`]),
      `A schema for this app in Postgres, closed to the project’s Data API`,
      `Edge Function ${name}, which lets in only the devices you name`,
    ],

    async look(h) {
      if (h.project === FRESH) {
        const wrong = base.newProject!.check(projectName(h.name));
        if (wrong) throw new ToolError(wrong);
        if ((await projects()).some((p) => p.name === projectName(h.name))) throw new ToolError(`You have a Supabase project named ${projectName(h.name)}. Pick it in the list.`);
        return;
      }
      await awake(h, () => {});
      if (!h.made.function && (await functions(h.project)).includes(h.name)) throw new ToolError(taken('Edge Function', h.name, 'This Supabase project'));
      const there = await sql<{ x: number }>(h.project, `select 1 as x from pg_namespace where nspname = '${schemaOf(h.app)}'`);
      if (!h.made.schema && there.length) throw new ToolError(taken('schema', schemaOf(h.app), 'This Supabase project'));
    },
    async make(h, saved, step) {
      if (h.project === FRESH) {
        const name = projectName(h.name);
        // One that is there was made by a try that stopped before it was told the id.
        h.project = (h.made.project ? (await projects()).find((p) => p.name === name)?.id : undefined) ?? (h.made.project = 'yes', await saved(), await createProject(name));
        h.place = name;
        await saved();
      }
      await awake(h, step);
      h.made.schema = 'yes';
      h.made.function = 'yes';
      await saved();
      await deployFunction(h.project, h.name, codeOf(h));
      h.address = `${host(h.project)}/functions/v1/${h.name}`;
      await saved();
    },
    // A copy of the function that runs already keeps the list it started with, for minutes. A new version starts anew.
    async setKeys(h) {
      await setSecret(h.project, secretOf(h), Buffer.from(keyList(h.keys)).toString('base64'));
      await deployFunction(h.project, h.name, codeOf(h));
    },
    /** The key every web page of the project carries must not reach the schema through Supabase's own API. */
    async checkClosed(h, tables) {
      const key = await publishableKey(h.project);
      for (const table of [...tables, '_helenite_state']) {
        const { status } = await services.ask(`${host(h.project)}/rest/v1/${table}?select=*&limit=1`, { apikey: key, 'accept-profile': schemaOf(h.app) });
        if (status >= 200 && status < 300) throw new ToolError(`Supabase’s Data API shows the table ${table} to anyone. Take the schema ${schemaOf(h.app)} out of the exposed schemas at ${dash(h.project)}/settings/api. No rows were sent.`);
        if (status >= 500) throw new ToolError(`Could not check that Supabase’s Data API is closed (it answered ${status}). No rows were sent. Try again in a minute.`);
      }
    },
    async remove(h, saved) {
      if (h.project !== FRESH) {
        await awake(h, () => {});
        if (h.made.function) {
          if ((await functions(h.project)).includes(h.name)) await deleteFunction(h.project, h.name);
          await unsetSecret(h.project, secretOf(h));
          delete h.made.function;
          await saved();
        }
        if (h.made.schema) {
          const s = schemaOf(h.app);
          await sql(h.project, `drop schema if exists ${s} cascade; do $$ begin if exists (select 1 from pg_roles where rolname = '${s}') then drop owned by ${s}; drop role ${s}; end if; end $$;`);
          delete h.made.schema;
          await saved();
        }
      }
    },
    page: (h) => (h.project === FRESH ? 'https://supabase.com/dashboard' : dash(h.project)),
    limits: { rowBytes: 5_000_000, strict: true },
  };
}
const projectName = (name: string) => name.slice(0, 30).replace(/-$/, '');
