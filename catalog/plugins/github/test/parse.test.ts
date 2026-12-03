import { describe, expect, it } from 'vitest';
import { parseCommitDetail, parseCommits, parsePull, parsePulls, SEP } from '../src/parse';
import { withDefaults, DEFAULT_SETTINGS } from '../src/settings';

describe('parsePulls', () => {
  it('reads the list of gh pr list --json', () => {
    const json = JSON.stringify([
      { number: 7, title: 'Fix login', state: 'OPEN', isDraft: true, author: { login: 'ann' }, updatedAt: '2026-12-01T10:00:00Z', headRefName: 'fix/login', url: 'https://github.com/o/r/pull/7' },
    ]);
    expect(parsePulls(json)).toEqual([
      { number: 7, title: 'Fix login', state: 'OPEN', isDraft: true, author: 'ann', updatedAt: '2026-12-01T10:00:00Z', headRefName: 'fix/login', url: 'https://github.com/o/r/pull/7' },
    ]);
  });

  it('refuses output that is not a list', () => {
    expect(() => parsePulls('{}')).toThrow(/did not return a list/);
  });
});

describe('parsePull', () => {
  it('reads checks, comments and labels, with missing fields as empty', () => {
    const pr = parsePull(JSON.stringify({
      number: 3, title: 'T', state: 'MERGED', isDraft: false, author: { login: 'bo' },
      labels: [{ name: 'bug' }], comments: [{ author: { login: 'cy' }, createdAt: 'x', body: 'hi' }],
      statusCheckRollup: [{ name: 'build', conclusion: 'FAILURE' }, { context: 'lint', state: 'PENDING' }],
    }));
    expect(pr.labels).toEqual(['bug']);
    expect(pr.comments).toEqual([{ author: 'cy', createdAt: 'x', body: 'hi' }]);
    expect(pr.checks).toEqual([{ name: 'build', conclusion: 'FAILURE' }, { name: 'lint', conclusion: 'PENDING' }]);
    expect(pr.body).toBe('');
    expect(pr.additions).toBe(0);
  });
});

describe('parseCommits', () => {
  it('splits each git log line on the separator, and keeps a subject that has the separator in it', () => {
    const line = ['abc', 'abc1234', 'Ann', '2026-12-01T10:00:00+00:00', `Fix${SEP}x`].join(SEP);
    expect(parseCommits(`${line}\n`)).toEqual([
      { sha: 'abc', short: 'abc1234', author: 'Ann', date: '2026-12-01T10:00:00+00:00', subject: `Fix${SEP}x` },
    ]);
  });

  it('returns nothing for empty output', () => {
    expect(parseCommits('')).toEqual([]);
  });
});

describe('parseCommitDetail', () => {
  it('reads the header, the subject and the body, and keeps the stat', () => {
    const show = ['abc', 'abc1234', 'Ann', 'ann@example.com', '2026-12-01T10:00:00+00:00', 'Add thing\n\nMore detail\nand more'].join(SEP);
    const d = parseCommitDetail(show, ' 2 files changed\n');
    expect(d).toMatchObject({ sha: 'abc', email: 'ann@example.com', subject: 'Add thing', body: 'More detail\nand more', stat: '2 files changed' });
  });
});

describe('withDefaults (plugin settings)', () => {
  it('gives the defaults on the first run', () => {
    expect(withDefaults(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps limits and drops a bad PR state', () => {
    const s = withDefaults({ prLimit: 500, commitLimit: 0, prState: 'nope' });
    expect(s.prLimit).toBe(100);
    expect(s.commitLimit).toBe(1);
    expect(s.prState).toBe('open');
  });
});
