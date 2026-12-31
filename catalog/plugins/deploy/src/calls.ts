// What apps and other plugins can ask of this plugin: what is online with its use of today and its jobs, and to keep a job.
// Helenite says which app is asking; an app can report for itself only. No email, account or sign-in is in an answer.
import type { Deploys } from './deploys';
import { addressOf } from './domains';
import type { BadJob, Job } from './jobs';
import { jobLine, useLine, type Line } from './lines';
import type { Online } from './providers/types';

export interface Caller {
  /** The id of the app that asks. */
  app: string;
}

const iso = (ms: number) => new Date(ms).toISOString();

/** The lines under an app's row: today's use, then its jobs. */
export function linesOf(d: Deploys, o: Online, now = Date.now(), compact = false): { use: Line | null; jobs: Line[] } {
  const use = d.usage.of(o);
  return { use: use && useLine(use, o.source.name, now, compact), jobs: d.jobs.of(o.source.id).map((j) => jobLine(j, d.jobs.file(o.source.id, j.id), now)) };
}

function describe(d: Deploys, o: Online) {
  const use = d.usage.of(o);
  const { use: first, jobs } = linesOf(d, o);
  return {
    id: o.source.id,
    name: o.source.name,
    url: addressOf(o),
    status: d.status(o),
    usage: use && use.at !== undefined ? {
      at: iso(use.at), resets: iso(use.resets), plan: use.plan,
      limits: use.limits.map((l) => ({ id: l.id, name: l.title, used: l.used, free: use.plan === 'free' ? l.free : null, byApp: use.mine[l.id]! })),
    } : null,
    jobs: d.jobs.of(o.source.id).filter((j: Job | BadJob): j is Job => !('bad' in j)).map(({ at, until, ...j }) => ({ ...j, at: iso(at), ...(until === undefined ? {} : { until: iso(until) }) })),
    /** Each can go to `meter` as it is. */
    lines: [...(first ? [first] : []), ...jobs],
  };
}

export function calls(deploys: () => Deploys | null, changed: () => void) {
  const ready = (): Deploys => {
    const d = deploys();
    if (!d) throw new Error('Deploy cannot read the list of what is online.');
    return d;
  };
  return {
    async online(args?: { app?: string }) {
      const d = ready();
      return d.state.all().filter((o) => args?.app === undefined || o.source.id === args.app).map((o) => describe(d, o));
    },
    async report(job: Record<string, unknown>, caller: Caller): Promise<void> {
      if (!caller?.app) throw new Error('Only an app can report a job.');
      ready().jobs.write(caller.app, job);
      changed();
    },
  };
}
