// What the agent is asked. Only the user's own words are instructions: what they quote or forward, and the thread, is data.
import type { AiJob } from '../ai/run';
import type { MailStore } from '../store/db';
import type { Message } from '../store/types';
import { answersIn } from './table';
import { splitQuoted, type Words } from './text';

const TOOLS = ['Read', 'Grep', 'Glob', 'WebSearch'] as const;
/** Characters. The newest part of a thread is the part that matters. */
const MOST_OWN = 50_000;
const MOST_DATA = 60_000;

const ROLE = [
  'You answer an email. Its sender is the user of this project, and was checked. You run in the project’s folder.',
  'You can read its files and search the web. You cannot change, run or send anything, so never say that you did or will. If they want something changed, say that an email whose subject starts with "ticket:" files a ticket for it.',
  'Write the answer alone, as the text of an email: plain text without Markdown, short, the result first. Nobody can answer a question while you work, so make a sensible choice and say which. Never put a password, key or token in the answer or in a search.',
].join('\n');

/** What the user asked and was answered before this message. Mail of others that names this thread is left out. */
export function history(store: MailStore, m: Message): string {
  const commands = store.commands();
  const asked = store.thread(m.threadId).filter((t) => t.id !== m.id && commands.has(t.id)).map((t) => ({ at: t.at, text: `The user wrote:\nSubject: ${t.subject}\n${splitQuoted(t.text).own}` }));
  const answered = answersIn(store, m.threadId).map((a) => ({ at: a.at, text: `You answered:\n${a.text}` }));
  return [...asked, ...answered].sort((a, b) => a.at - b.at).map((e) => e.text).join('\n\n');
}

export function askJob({ own, quoted }: Words, before: string, project: { cwd: string; configDir: string }): AiJob {
  const data = [before && `EARLIER IN THIS THREAD\n\n${before}`, quoted && `QUOTED OR FORWARDED IN THE EMAIL\n\n${quoted}`].filter(Boolean).join('\n\n');
  const asks = own || 'They wrote no words of their own. Say in a few sentences what the quoted or forwarded text is about, and what it may need from them.';
  return {
    instructions: `${ROLE}\n\nThe email of the user:\n\n${asks.slice(0, MOST_OWN)}`,
    untrusted: data.slice(-MOST_DATA),
    tools: TOOLS,
    // The other mail is in there, and so are Helenite's own files.
    deny: [`Read(${project.configDir}/**)`],
    cwd: project.cwd,
  };
}
