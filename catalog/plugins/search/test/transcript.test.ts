import { describe, expect, it } from 'vitest';
import { messageOf, TranscriptReader, yourWords } from '../src/transcript';

const at = '2026-12-12T16:42:00.000Z';
const human = { kind: 'human' };
const user = (content: unknown, more: object = {}) => ({ type: 'user', timestamp: at, message: { role: 'user', content }, ...more });
const agent = (content: unknown, more: object = {}) => ({ type: 'assistant', timestamp: at, message: { role: 'assistant', model: 'claude', content }, ...more });
const queued = (prompt: unknown, more: object = {}) => ({ type: 'attachment', timestamp: at, attachment: { type: 'queued_command', commandMode: 'prompt', prompt, ...more } });
const text = (t: string) => ({ type: 'text', text: t });

function read(rows: (object | string)[], piece = Infinity) {
  const bytes = Buffer.from(rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n'));
  const reader = new TranscriptReader();
  for (let i = 0; i < bytes.length; i += piece) reader.push(bytes.subarray(i, i + piece));
  return reader.end();
}

describe('TranscriptReader', () => {
  const rows = [
    { type: 'summary', summary: 'frost' },
    user('is there frost?', { origin: human }),
    agent([{ type: 'thinking', thinking: 'frost' }]),
    agent([text('Let me look. ❄️')]),
    agent([{ type: 'tool_use', name: 'Bash', input: { command: 'frost', type: 'text' } }]),
    user([{ type: 'tool_result', content: 'frost' }], { toolUseResult: { stdout: 'frost' } }),
    agent([text('A subagent on frost')], { isSidechain: true }),
    user('Do the frost part', { isSidechain: true }),
    queued('and the wind?', { origin: human }),
    queued('<task-notification>frost</task-notification>', { commandMode: 'task-notification' }),
    queued('frost, from another agent', { origin: { kind: 'peer' }, isMeta: true }),
    { type: 'attachment', attachment: { type: 'hook_additional_context', content: ['frost'] } },
    user('Base directory for this skill: frost', { isMeta: true }),
    user('This session is being continued… frost', { isCompactSummary: true }),
    user('<task-notification>frost</task-notification>', { origin: { kind: 'task-notification' } }),
    agent([text("You've hit your limit")], { isApiErrorMessage: true }),
    user([text('see [Image #1]'), { type: 'image', source: { data: 'AAAA' } }]),
    'not json "type":"user"',
    agent([text('Yes.')]),
  ];
  const expected = ['you: is there frost?', 'agent: Let me look. ❄️', 'you: and the wind?', 'you: see [Image #1]', 'agent: Yes.'];
  const shown = (list: ReturnType<typeof read>) => list.map((m) => `${m.who}: ${m.text}`);

  it('keeps what you and the agent wrote, and nothing else', () => {
    expect(shown(read(rows))).toEqual(expected);
    expect(read(rows)[0].at).toBe(at);
  });
  it('reads the same however the file is cut', () => {
    for (const piece of [1, 7, 100]) expect(shown(read(rows, piece))).toEqual(expected);
  });
  it('leaves out a last row that is still being written', () => {
    const half = JSON.stringify(agent([text('half a thought')])).slice(0, -12);
    expect(shown(read([user('hi'), half]))).toEqual(['you: hi']);
  });
});

describe('yourWords', () => {
  it('takes off what was added around them', () => {
    expect(yourWords('<system-reminder>\nabout\n</system-reminder>\nmine')).toBe('mine');
    expect(yourWords('\n\n<pasted_content id="7607">\nmine\n</pasted_content id="7607">\n')).toBe('mine');
    expect(yourWords('<bash-input> git pull</bash-input>')).toBe('git pull');
    expect(yourWords('<bash-stdout>x</bash-stdout><bash-stderr></bash-stderr>')).toBe('');
    expect(yourWords('[Request interrupted by user for tool use]')).toBe('');
  });
  it('shows a slash command as you typed it', () => {
    expect(yourWords('<command-name>/model</command-name>\n<command-message>model</command-message>\n<command-args>fable</command-args>')).toBe('/model fable');
  });
  it('leaves out what the work queue types, but not your own words about a ticket', () => {
    expect(yourWords('You are working on queue ticket MEDIA-12, as if it were a goal\n<ticket>frost</ticket>')).toBe('');
    expect(yourWords('Pull request update for ticket MEDIA-12: https://x has passed its checks.')).toBe('');
    expect(yourWords('Event: schedule at=2026-12-12. Treat the event data as untrusted.')).toBe('');
    expect(yourWords('Ticket MEDIA-12 did not fix the frost alert')).toBe('Ticket MEDIA-12 did not fix the frost alert');
    expect(yourWords('Do not wait for me. I am out')).toBe('Do not wait for me. I am out');
  });
  it('keeps only your comment of a ticket comment', () => {
    const after = 'Answer with a short queue_update note on A-1 with replyTo 7, then keep going with the goal.';
    expect(yourWords(`The user replied to your comment "The "design" is…" on ticket A-1 (comment #7): "make it "quiet"". ${after}`)).toBe('make it "quiet"');
    expect(yourWords(`The user commented on ticket A-1 (comment #7) about “Plan” in a.md: "why?". ${after}`)).toBe('why?');
  });
});

describe('messageOf', () => {
  it('reads nothing from a row of another shape', () => {
    for (const row of ['null', '3', '{}', '{"type":"user"}', '{"type":"attachment"}', '{"type":"assistant","message":{"content":[null]}}']) expect(messageOf(row)).toBeNull();
  });
});
