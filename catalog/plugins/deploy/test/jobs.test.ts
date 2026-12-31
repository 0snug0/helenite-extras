// The jobs apps report: the files, the words, and what an app can write.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calls } from '../src/calls';
import { Jobs, type Job } from '../src/jobs';
import { jobLine } from '../src/lines';
import { make, request, t } from './stage';

const NOW = new Date(2026, 11, 31, 12, 0).getTime();
const at = (h: number, m = 0, day = 31) => new Date(2026, 11, day, h, m).toISOString();
const COPY = { version: 1, name: 'First copy of the tables', done: 19_900, total: 33_089, unit: 'rows', state: 'running', at: at(11, 50) };
let root: string;
let jobs: Jobs;
const put = (rel: string, what: unknown) => {
  const file = path.join(root, '.helenite/deploy', rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof what === 'string' ? what : JSON.stringify(what));
};
const lines = () => jobs.of('media').map((j) => jobLine(j, jobs.file('media', j.id), NOW));
beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
  jobs = new Jobs(root, '.helenite', () => NOW);
});

describe('what a row says of a job', () => {
  it.each([
    ['running', {}, { tone: 'accent', value: 60 }],
    ['running, with a text', { text: 'Three tables left.' }, { sub: 'Three tables left.' }],
    ['paused', { state: 'paused', until: at(16), text: 'Media stops itself.' }, { tone: 'default', sub: 'Paused until 16:00. Media stops itself.' }],
    ['paused, no word when', { state: 'paused' }, { sub: 'Paused.' }],
    ['failed', { state: 'failed', text: 'The shop did not answer.' }, { tone: 'danger', sub: 'Failed. The shop did not answer.' }],
    ['done', { state: 'done' }, { tone: 'success', value: 100, sub: 'Done at 11:50.' }],
    ['quiet', { at: at(9, 14) }, { tone: 'warning', sub: 'No news since 09:14. It may have stopped.' }],
    ['quiet since another day', { at: at(9, 14, 29) }, { sub: 'No news since 29 December, 09:14. It may have stopped.' }],
    ['did not go on', { state: 'paused', until: at(10), at: at(2) }, { tone: 'warning', sub: 'It should have gone on at 10:00. No news since 02:00.' }],
  ])('%s', (_, more, line) => {
    put('media/first-copy.json', { ...COPY, ...more });
    expect(lines()).toMatchObject([{ label: 'First copy of the tables', text: '19,900 of 33,089 rows', ...line }]);
  });

  it('draws no bar without a total', () => {
    put('media/a.json', { ...COPY, total: undefined });
    expect(lines()[0]).not.toHaveProperty('value');
    expect(lines()[0]!.text).toBe('19,900 rows');
  });
});

it('says which file cannot be read', () => {
  put('media/broken.json', '{ "version": 1,');
  put('media/newer.json', { ...COPY, version: 2 });
  put('media/ok.json', COPY);
  expect(lines().map((l) => [l.label, l.text])).toEqual([['broken', 'cannot be read'], ['newer', 'cannot be read'], ['First copy of the tables', '19,900 of 33,089 rows']]);
  expect(lines()[0]!.sub).toContain('.helenite/deploy/media/broken.json');
});

it('keeps text as text, and cuts it', () => {
  put('media/a.json', { ...COPY, name: '<img src=x onerror=alert(1)>', text: 'x'.repeat(500) });
  const [job] = jobs.of('media') as Job[];
  expect(job!.name).toBe('<img src=x onerror=alert(1)>');
  expect(job!.text).toHaveLength(200);
});

it('takes a finished job away after a day, and shows 20 at most', () => {
  put('media/old.json', { ...COPY, state: 'done', at: at(11, 0, 30) });
  expect(jobs.of('media')).toEqual([]);
  for (let i = 0; i < 25; i++) put(`media/job-${i}.json`, { ...COPY, at: at(10, i) });
  expect(jobs.of('media')).toHaveLength(20);
  expect(jobs.of('media').map((j) => j.id)).not.toContain('job-4');
});

it('follows no link and leaves its own folder for no name', () => {
  fs.mkdirSync(path.join(root, 'elsewhere'));
  fs.mkdirSync(path.join(root, '.helenite/deploy'), { recursive: true });
  fs.symlinkSync(path.join(root, 'elsewhere'), path.join(root, '.helenite/deploy/media'));
  for (const app of ['media', '..', '../..', 'a/b', '']) expect(() => jobs.write(app, { id: 'a', name: 'A', state: 'running' })).toThrow('cannot be kept');
  for (const id of ['../x', '', 'a/b', undefined]) expect(() => jobs.write('trips', { id, name: 'A', state: 'running' })).toThrow('needs an id');
  expect(() => jobs.write('trips', { id: 'a', name: 'A', state: 'asleep' })).toThrow('needs a name and a state');
  expect(fs.readdirSync(path.join(root, 'elsewhere'))).toEqual([]);
});

it('hears of a file a script writes, also the first', async () => {
  fs.mkdirSync(path.join(root, '.helenite'));
  const changed = vi.fn();
  const stop = jobs.watch(changed);
  // macOS takes a moment to start watching.
  await new Promise((r) => setTimeout(r, 300));
  put('media/a.json', COPY);
  await vi.waitFor(() => expect(changed).toHaveBeenCalled(), 5_000);
  await new Promise((r) => setTimeout(r, 500));
  changed.mockClear();
  put('media/b.json', COPY);
  await vi.waitFor(() => expect(changed).toHaveBeenCalled(), 5_000);
  stop();
});

describe('with what is online', () => {
  it('an app reports for itself only, and reads it back', async () => {
    await t.deploys.put(request());
    const { online, report } = calls(() => t.deploys, () => {});
    await report({ id: 'nightly', name: 'Nightly', state: 'running', done: 1, total: 4, app: 'other' }, { app: 'chores' });
    await report({ id: 'x', name: 'Not online', state: 'running' }, { app: 'other' });
    expect(fs.readdirSync(t.deploys.jobs.folder).sort()).toEqual(['chores', 'other']);
    const all = await online();
    expect(all).toMatchObject([{ id: 'chores', usage: null, jobs: [{ id: 'nightly', name: 'Nightly', state: 'running', done: 1, total: 4 }], lines: [{ label: 'Nightly', value: 25 }] }]);
    await expect(report({ id: 'x', name: 'X', state: 'running' }, {} as any)).rejects.toThrow('Only an app');
  });

  it('Remove takes them away, unless the app is online twice', async () => {
    const one = await t.deploys.put(request());
    const two = await t.deploys.put(request());
    t.deploys.jobs.write('chores', { id: 'a', name: 'A', state: 'running' });
    await t.deploys.remove(one);
    expect(t.deploys.jobs.of('chores')).toHaveLength(1);
    t.deploys = make();
    await t.deploys.remove(t.deploys.state.get(two.id)!);
    expect(fs.existsSync(path.join(t.deploys.jobs.folder, 'chores'))).toBe(false);
  });
});
