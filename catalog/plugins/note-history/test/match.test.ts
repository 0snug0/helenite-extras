import { homedir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { names, sessionAt, type Call } from '../src/match';
import { sessionName } from '../src/sessions';
import { callsIn } from '../src/transcript';

const ROOT = '/work/trips';
const NOTE = `${ROOT}/Plans/Lake.md`;
const edit = (session: string, file: string, from = 100, to?: number): Call => ({ session, file, from, to });
const shell = (session: string, command: string, from = 100, to?: number, cwd = ROOT): Call => ({ session, command, cwd, from, to });

describe('the session at a time', () => {
  it('is the one whose edit tool wrote the file', () => {
    expect(sessionAt(NOTE, 150.7, [edit('a', NOTE, 100, 150)])).toBe('a');
  });
  it('is the one whose shell command names the note, also while it still runs', () => {
    expect(sessionAt(NOTE, 150, [shell('a', 'echo hi >> Plans/Lake.md')])).toBe('a');
  });
  it('is none before the call began or after it ended', () => {
    const calls = [edit('a', NOTE, 100, 200)];
    expect(sessionAt(NOTE, 99, calls)).toBeNull();
    expect(sessionAt(NOTE, 201, calls)).toBeNull();
  });
  it('is none when two sessions match, and one when it matches twice', () => {
    expect(sessionAt(NOTE, 150, [edit('a', NOTE), shell('b', `cp x ${NOTE}`)])).toBeNull();
    expect(sessionAt(NOTE, 150, [edit('a', NOTE), shell('a', `cp x ${NOTE}`)])).toBe('a');
  });
  it('is found by any of the paths of a note behind a link, and by all of them together', () => {
    const both = [NOTE, '/link/Plans/Lake.md'];
    expect(sessionAt(both, 150, [edit('a', '/link/Plans/Lake.md')])).toBe('a');
    expect(sessionAt(both, 150, [edit('a', '/link/Plans/Lake.md'), edit('b', NOTE)])).toBeNull();
  });
  it('is none for the same note in a worktree, or in another folder', () => {
    const tree = `${ROOT}/.claude/worktrees/w`;
    expect(sessionAt(NOTE, 150, [edit('a', `${tree}/Plans/Lake.md`), edit('b', `${ROOT}/Old/Lake.md`)])).toBeNull();
    expect(sessionAt(NOTE, 150, [shell('a', 'echo hi > Plans/Lake.md', 100, 200, tree), shell('b', 'echo hi > Old/Lake.md')])).toBeNull();
  });
});

describe('a shell command names a note', () => {
  const yes: [string, string?][] = [
    [`cat > ${NOTE} <<'E'`],
    [`python3 - <<'E'\np='Plans/Lake.md'\nopen(p,'w').write("x")\nE`],
    ['sed -i "" s/a/b/ ./Plans/Lake.md && git diff'],
    ['cd Plans && echo x >Lake.md'],
    ['cd /work; cd trips; tee "Plans/Lake.md"'],
    ['echo x > ../Plans/Lake.md', `${ROOT}/Old`],
    [`echo x > ${NOTE}`, undefined],
  ];
  it.each(yes)('%s', (command, cwd = ROOT) => expect(names(command, NOTE, cwd)).toBe(true));

  const no: [string, string?][] = [
    ['python3 fill.py'],
    ['echo x > Lake.md'],
    ['echo x > Plans/Lake.md.bak'],
    ['echo x > "$OUT/Plans/Lake.md"'],
    ['echo x > Other/Plans/Lake.md'],
    ['cd /elsewhere && echo x > Plans/Lake.md'],
    ['cd "$DIR" && echo x > Plans/Lake.md'],
    ['git -C /elsewhere checkout Plans/Lake.md'],
    ['scp a host:Plans/Lake.md'],
    ['echo x > "Plans/Lake.md copy"'],
  ];
  it.each(no)('not: %s', (command, cwd = ROOT) => expect(names(command, NOTE, cwd)).toBe(false));

  it('with spaces, quoted or escaped, and not when it is the end of a longer name', () => {
    const spaced = `${ROOT}/Plans/My lake.md`;
    expect(names('echo x > "Plans/My lake.md"', spaced, ROOT)).toBe(true);
    expect(names('echo x > Plans/My\\ lake.md', spaced, ROOT)).toBe(true);
    const short = `${ROOT}/lake.md`;
    expect(names('echo x > "My lake.md"', short, ROOT)).toBe(false);
    expect(names('echo x > My\\ lake.md', short, ROOT)).toBe(false);
  });

  it('from the home folder', () => {
    const note = `${homedir()}/n/My lake.md`;
    for (const c of ['echo > ~/n/My\\ lake.md', 'echo > "$HOME/n/My lake.md"', 'cd ~/n && echo > "My lake.md"', 'cd "${HOME}/n" && echo > "My lake.md"']) expect(names(c, note, '/')).toBe(true);
  });
});

describe('the calls in a transcript', () => {
  const at = (ms: number) => new Date(ms).toISOString();
  const use = (id: string, name: string, input: object, ms: number) => ({ type: 'assistant', timestamp: at(ms), cwd: ROOT, message: { content: [{ type: 'tool_use', id, name, input }] } });
  const start = (id: string, name: string, input: object, ms: number) => ({ type: 'call-started', timestamp: at(ms), toolUseId: id, name, input });
  const result = (id: string, ms: number, is_error = false) => ({ type: 'user', timestamp: at(ms), cwd: ROOT, message: { content: [{ type: 'tool_result', tool_use_id: id, is_error }] } });
  const read = (...rows: object[]) => callsIn(`{"cut "tool_use"\n${rows.map((r) => JSON.stringify(r)).join('\n')}\n{"half`, 's');
  const bash = { command: 'echo x > Plans/Lake.md' };
  const file = { file_path: NOTE };

  it('run from when they started, not from when they were asked for', () => {
    expect(read(use('1', 'Bash', bash, 100), start('1', 'Bash', bash, 500), result('1', 600))).toEqual([{ session: 's', ...bash, cwd: ROOT, from: 500, to: 600 }]);
    expect(read(start('1', 'Bash', bash, 500), use('1', 'Bash', bash, 100))).toEqual([{ session: 's', ...bash, cwd: ROOT, from: 500, to: undefined }]);
  });
  it('leave out commands that only read or were not let through', () => {
    expect(read(use('1', 'Bash', bash, 100), result('1', 200), use('2', 'Bash', bash, 300))).toEqual([]);
  });
  it('take an edit without a start once it worked, and none that failed', () => {
    expect(read(use('1', 'Edit', file, 100), result('1', 200))).toEqual([{ session: 's', file: NOTE, from: 100, to: 200 }]);
    expect(read(use('1', 'Write', file, 100))).toEqual([]);
    expect(read(start('1', 'Write', file, 100), result('1', 200, true))).toEqual([]);
    expect(read(start('1', 'Read', file, 100), result('1', 200))).toEqual([]);
  });
});

it('a ticket’s session is called by the ticket’s id and title', () => {
  expect(sessionName('TRIPS-14 - Check the times', 'TRIPS-14')).toBe('TRIPS-14 Check the times');
  expect(sessionName('Check the times', 'TRIPS-14')).toBe('TRIPS-14 Check the times');
  expect(sessionName('Plan a rainy Saturday', 'agent:daily')).toBe('Plan a rainy Saturday');
});
