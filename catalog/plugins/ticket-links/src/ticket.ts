// Opening New ticket. `newTicket` is the work queue plugin's own method, not a documented API, so the call is guarded:
// anything unexpected throws, and the note is left as it was.

interface WorkQueue {
  newTicket(parent: undefined, prompt: string): Promise<unknown>;
}

const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const CHANGED = 'The Work queue plugin has changed, so its ticket could not be read. Look on the board before trying again.';

export const canAsk = (queue: unknown): queue is WorkQueue => typeof (queue as Partial<WorkQueue> | null | undefined)?.newTicket === 'function';

/**
 * Opens New ticket with the prompt and gives the ids it added, once a draft still being written is filed. None when the
 * dialog was closed, or when the draft failed: the queue says so itself.
 */
export async function askTicket(queue: unknown, prompt: string): Promise<string[]> {
  if (!canAsk(queue)) throw new Error('Turn on the Work queue plugin to make tickets.');
  const added = (await queue.newTicket(undefined, prompt)) as { ids?: unknown; later?: unknown } | null | undefined;
  if (added == null) return [];
  const ids = added.later ? await added.later : added.ids;
  if (!isIds(ids)) throw new Error(CHANGED);
  return ids;
}
