// Filing a report as a ticket. `newTicket` is the work queue plugin's own method, not a documented API, so the call is
// guarded: anything unexpected throws, and the report is left as it was.
import type { Report } from './report';

interface Added { ids: string[]; later: Promise<string[]> | null }
interface WorkQueue {
  newTicket?(parent: undefined, prompt: string, context: undefined, direct: boolean): Promise<unknown>;
}

const BODY_LIMIT = 6000;

export function ticketPrompt(r: Report, project: string): string {
  const what = r.kind === 'feature' ? 'feature request' : r.kind === 'bug' ? 'bug report' : 'report';
  const about = [r.severity && `severity ${r.severity}`, project && `filed from the project ${project}`].filter(Boolean).join(', ');
  const body = r.body.length > BODY_LIMIT ? `${r.body.slice(0, BODY_LIMIT)}\n\n(Cut here: the report file has the rest.)` : r.body;
  // The title leads: a queue that cannot draft takes the first line as the ticket's title.
  return [
    r.title,
    '',
    `One ticket for this ${what} an agent filed${about ? ` (${about})` : ''}.`,
    r.kind === 'feature'
      ? 'First check that it is still missing. If it is already there, close the ticket as dropped and say what you saw.'
      : 'First check that the problem still happens. If it does not, close the ticket as dropped and say what you saw.',
    `The report is at ${r.path}.`,
    '',
    body,
  ].join('\n');
}

const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const CHANGED = 'The Work queue plugin has changed, so this ticket could not be confirmed. Check the queue before trying again.';

/** The id of the ticket filed (the first, when the draft split it), waiting for a draft still being written. */
export async function fileTicket(queue: unknown, prompt: string): Promise<string> {
  const q = queue as WorkQueue | null | undefined;
  if (typeof q?.newTicket !== 'function') throw new Error('Turn on the Work queue plugin to make tickets.');
  const added = (await q.newTicket(undefined, prompt, undefined, true)) as Added | null | undefined;
  if (added == null) throw new Error('The ticket was not filed.');
  if (!isIds(added.ids)) throw new Error(CHANGED);
  const ids: unknown = added.later ? await added.later : added.ids;
  if (!isIds(ids)) throw new Error(CHANGED);
  if (!ids[0]) throw new Error('The ticket was not filed. The Work queue says why.');
  return ids[0];
}
