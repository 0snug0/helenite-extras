// Helenite's own window calls. Neither is a documented API, so each is checked and a missing one does nothing.
import type { StatusChange } from './tracker';
import type { Helper } from './watcher';

export interface Agent {
  onStatus(cb: (e: StatusChange) => void): () => void;
  subagents?(): Promise<Helper[]>;
}

interface Host {
  agent?: Partial<Agent>;
  app?: { notify?: (title: string, body: string, onClick?: () => void) => void };
}

const host = (win: unknown) => (win as { helenite?: Host } | undefined)?.helenite;

/** Null until the agent link is there. */
export function agentOf(win: unknown): Agent | null {
  const agent = host(win)?.agent;
  return typeof agent?.onStatus === 'function' ? (agent as Agent) : null;
}

export function notifyOf(win: unknown): NonNullable<NonNullable<Host['app']>['notify']> | null {
  const notify = host(win)?.app?.notify;
  return typeof notify === 'function' ? notify : null;
}

export async function helpersOf(agent: Agent): Promise<readonly Helper[]> {
  const list = await agent.subagents?.();
  return Array.isArray(list) ? list : [];
}

/** Tries `hook` now and every 2 s for a minute: the agent link can be installed after plugins load. */
export function whenThere(hook: () => boolean, every: (run: () => void, ms: number) => () => void): () => void {
  if (hook()) return () => {};
  let tries = 0;
  const stop = every(() => {
    if (hook() || ++tries >= 30) stop();
  }, 2000);
  return stop;
}
