// The order of work for an address of the user's own: look, add, see whether it works, take it off. What is asked of
// Cloudflare is in providers/worker-domain.ts.
import type { Link, Online } from './providers/types';
import { Changed, hostOf, NeedsToken, NO_CONNECTION, problemLink, said, type Look, type WorkerDomain } from './providers/worker-domain';
import type { State } from './state';

export { hostOf, type Look };

export interface Problem {
  text: string;
  link?: Link;
  /** There is no token to look with. */
  needs?: NeedsToken['action'];
  /** It can be put right without changing the address. */
  again: boolean;
}

interface Deps {
  state: State;
  open(o: Online): Promise<WorkerDomain>;
  /** One thing at a time, and the row says what. */
  work<T>(o: Online, first: string, fn: (step: (text: string) => void) => Promise<T>): Promise<T>;
  busy(o: Online): boolean;
  changed(): void;
}

const upper = (text: string) => text[0]!.toUpperCase() + text.slice(1);
export function problem(e: unknown): Problem {
  const link = problemLink(e);
  const why = said(e);
  return { text: why === NO_CONNECTION ? upper(why) : why, ...(link ? { link } : {}), ...(e instanceof NeedsToken ? { needs: e.action } : {}), again: !(e instanceof NeedsToken) && !/reaches no domain/.test(why) };
}

/** The address to open: the user's own as soon as it works. */
export const addressOf = (o: Online): string => (o.domain?.state === 'active' ? `https://${o.domain.host}` : o.url);

export class Domains {
  constructor(private deps: Deps) {}

  /** Whether there is a token to look with. Null: there is. */
  async needs(o: Online): Promise<Problem | null> {
    try {
      return await this.deps.open(o), null;
    } catch (e) {
      return problem(e);
    }
  }

  /** What is at the address. Changes nothing. */
  async check(o: Online, host: string): Promise<{ look: Look } | { problem: Problem }> {
    try {
      return { look: await (await this.deps.open(o)).look(host) };
    } catch (e) {
      return { problem: problem(e) };
    }
  }

  /**
   * Adds the address, and replaces only what was agreed to, by key. Throws when nothing was begun, as something else is
   * there now. From then on `o.domain` says how it went, also after a failure.
   */
  add(o: Online, host: string, agreed: string[]): Promise<void> {
    const { state } = this.deps;
    return this.deps.work(o, `Adding ${host}…`, async () => {
      if (o.at === undefined || o.made.removing) throw new Error(`${o.source.name} is not online.`);
      if (o.domain && !(o.domain.host === host && (o.domain.state === 'adding' || o.domain.fix === 'retry'))) throw new Error(`${o.source.name} has the address ${o.domain.host} already. Remove that first.`);
      let begun = !!o.domain;
      let w: WorkerDomain | undefined;
      try {
        w = await this.deps.open(o);
        await w.add(host, agreed, async ({ zone }) => {
          begun = true;
          // Before anything changes, so that Remove and Try again know of it.
          o.domain = { host, zone, state: 'adding', replaces: agreed };
          await state.save();
        });
        Object.assign(o.domain!, { state: 'waiting', since: Date.now() });
      } catch (e) {
        if (!begun) throw e instanceof Changed ? e : new Error(problem(e).text);
        const { why: _w, link: _l, fix: _f, ...rest } = o.domain!;
        const now = w ? await w.stopped({ ...rest, replaces: agreed }, e) : { state: rest.state, why: said(e), fix: 'retry' as const };
        o.domain = { ...rest, replaces: agreed, ...now, ...(now.state === 'waiting' || now.state === 'failed' ? { since: rest.since ?? Date.now() } : {}) };
      }
      await state.save();
    });
  }

  /** Goes on where adding stopped, with what was agreed to then. */
  retry(o: Online): Promise<void> {
    return this.add(o, o.domain!.host, o.domain!.replaces);
  }

  /** Tries the address, and notes what came of it. */
  async look(o: Online): Promise<void> {
    const d = o.domain;
    if (!d || d.state === 'adding' || d.fix || this.deps.busy(o)) return;
    let now: Awaited<ReturnType<WorkerDomain['state']>>;
    try {
      now = await (await this.deps.open(o)).state(d);
    } catch (e) {
      throw new Error(problem(e).text);
    }
    // Removed or added again since.
    if (o.domain !== d || this.deps.busy(o)) return;
    const { why: _w, link: _l, ...rest } = d;
    const next = { ...rest, ...now };
    if (JSON.stringify(next) === JSON.stringify(d)) return;
    o.domain = next;
    await this.deps.state.save();
    this.deps.changed();
  }

  /** Takes the address off, and nothing else. Gives what is left to say. */
  remove(o: Online): Promise<string | null> {
    return this.deps.work(o, `Taking ${o.domain!.host} off…`, async () => {
      const { host, zone } = o.domain!;
      const left = await (await this.deps.open(o)).remove(host, zone.id);
      delete o.domain;
      await this.deps.state.save();
      return left;
    });
  }
}
