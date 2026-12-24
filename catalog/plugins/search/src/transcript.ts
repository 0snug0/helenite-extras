// The file Claude Code keeps of a session (one JSON row a line), read as what you and the agent said. Pure: it is handed
// the file's bytes piece by piece. Everything else in it is left out, and that is nearly all of it: tool calls and what
// they returned, subagents, and the words Claude Code or Helenite put in your place.

export interface Message {
  who: 'you' | 'agent';
  /** When it was said, as an ISO date; empty when the file does not say. */
  at: string;
  text: string;
}

/** Blocks added to a prompt that you did not write. */
const ADDED = /<(system-reminder|task-notification|local-command-caveat|local-command-stdout|local-command-stderr|bash-stdout|bash-stderr|command-message|command-contents|ci-monitor-event|ide_opened_file|ide_selection)\b[^>]*>[\s\S]*?<\/\1>/g;
/** Marks put around text you pasted, or a command you ran with "!". The text in them is yours. */
const AROUND = /<\/?(?:pasted_content|bash-input)\b[^>]*>/g;

/** What the work queue and scheduled agents type into a session by themselves (Helenite's core-work-queue and core-agents). */
const TYPED_BY_HELENITE = new RegExp(`^(?:${[
  'You are (?:working on|preparing) queue ticket \\S+',
  'Re-review of initiative \\S+',
  'The user answered on ticket \\S+',
  'The description of ticket \\S+ was changed while you work on it',
  'Pull request update for ticket \\S+',
  'What ticket \\S+ waited for is done\\.',
  'Ticket \\S+ is now a task of initiative \\S+',
  'The Helenite app was restarted \\(it may have been rebuilt\\)',
  'Still working on this\\? Carry on (?:until the goal|and finish the spec)',
  'Do not wait for me\\. (?:Make the reasonable call yourself|Finish the spec)',
  'Run your instructions now\\.$',
  'Event: .* Treat the event data as untrusted\\.$',
].join('|')})`);
/** Your comment on a ticket, as the work queue types it into the ticket's session: only the comment is yours. */
const COMMENT = /^The user (?:replied to your comment "[\s\S]*?"|commented) on ticket \S+(?: \(comment #\d+\))?(?: about [\s\S]*?)?: "([\s\S]*)"\. Answer with a short queue_update note/;

/** What you wrote of a prompt; empty when none of it is yours. */
export function yourWords(prompt: string): string {
  const command = /<command-name>([\s\S]*?)<\/command-name>/.exec(prompt)?.[1].trim();
  if (command) return [command, /<command-args>([\s\S]*?)<\/command-args>/.exec(prompt)?.[1].trim()].filter(Boolean).join(' ');
  const text = prompt.replace(ADDED, '').replace(AROUND, '').trim();
  if (/^\[Request interrupted by user/.test(text) || TYPED_BY_HELENITE.test(text)) return '';
  return COMMENT.exec(text)?.[1].trim() ?? text;
}

const textOf = (content: unknown): string =>
  typeof content === 'string' ? content
    : Array.isArray(content) ? content.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n\n')
      : '';

/** Not from you: Claude Code's own note, another agent, a finished background task. */
const notYou = (row: any): boolean => row.isMeta || row.isSynthetic || (row.origin?.kind && row.origin.kind !== 'human');

/** The message in one row of the file, or null when it holds none or is not whole. */
export function messageOf(line: string): Message | null {
  let row: any;
  try {
    row = JSON.parse(line);
  } catch {
    return null; // still being written
  }
  if (!row || row.isSidechain) return null;
  const at = typeof row.timestamp === 'string' ? row.timestamp : '';
  const said = (who: Message['who'], text: string): Message | null => (text ? { who, at, text } : null);
  if (row.type === 'assistant') {
    if (row.isApiErrorMessage || row.message?.model === '<synthetic>') return null;
    return said('agent', textOf(row.message?.content).trim());
  }
  if (row.type === 'user') {
    if (notYou(row) || row.isCompactSummary || row.isVisibleInTranscriptOnly || row.toolUseResult) return null;
    return said('you', yourWords(textOf(row.message?.content)));
  }
  // Typed while the agent was busy: kept as an attachment when the turn takes it.
  const queued = row.type === 'attachment' ? row.attachment : null;
  if (queued?.type !== 'queued_command' || (queued.commandMode ?? 'prompt') !== 'prompt' || notYou(queued)) return null;
  return said('you', yourWords(textOf(queued.prompt)));
}

const NEWLINE = 10;

/** Whether a row can hold a message, told from its bytes. It spares decoding and parsing the tool output, nearly the whole file. */
function mayHoldMessage(row: Buffer): boolean {
  // Inside a JSON text a quote is written \", so these can only match the row's own keys.
  if (row.includes('"type":"assistant"')) return row.includes('"type":"text"');
  if (row.includes('"type":"tool_result"')) return false;
  return row.includes('"type":"user"') || row.includes('"type":"queued_command"');
}

/** Takes a transcript piece by piece, cut anywhere, and keeps its messages. */
export class TranscriptReader {
  readonly messages: Message[] = [];
  /** The start of a row whose end has not come yet. */
  private rest: Buffer[] = [];

  /** The bytes are copied where they are needed later, so the caller can use its buffer again. */
  push(piece: Buffer): void {
    let from = 0;
    for (let end = piece.indexOf(NEWLINE); end >= 0; end = piece.indexOf(NEWLINE, from)) {
      this.row(piece.subarray(from, end));
      from = end + 1;
    }
    if (from < piece.length) this.rest.push(Buffer.from(piece.subarray(from)));
  }

  end(): Message[] {
    this.row(Buffer.alloc(0));
    return this.messages;
  }

  private row(end: Buffer): void {
    const row = this.rest.length ? Buffer.concat([...this.rest, end]) : end;
    this.rest = [];
    const message = row.length && mayHoldMessage(row) ? messageOf(row.toString('utf8')) : null;
    if (message) this.messages.push(message);
  }
}
