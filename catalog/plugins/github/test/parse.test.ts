import { describe, expect, it } from 'vitest';
import { parseCommitDetail, parseCommits, repoFromRemote, SEP, toPullDetail, toPullSummary } from '../src/parse';
import { withBinPaths } from '../src/git';
import { withDefaults, DEFAULT_SETTINGS } from '../src/settings';

const apiPr = {
  number: 7, state: 'open', draft: true, author: 'ann', base: 'main', updatedAt: '2026-12-01T10:00:00Z', url: 'https://github.com/o/r/pull/7',
  untrusted: { title: 'Fix login', head: 'fix/login' },
};

describe('toPullSummary', () => {
  it('maps the API pull request to the list row', () => {
    expect(toPullSummary(apiPr)).toEqual({
      number: 7, title: 'Fix login', state: 'OPEN', isDraft: true, author: 'ann', updatedAt: '2026-12-01T10:00:00Z', headRefName: 'fix/login', url: 'https://github.com/o/r/pull/7',
    });
  });
});

describe('toPullDetail', () => {
  it('reads checks, comments and file totals, with missing fields as empty', () => {
    const pr = toPullDetail({
      ...apiPr, state: 'merged',
      checks: { checks: [{ state: 'failure', untrusted: { name: 'build' } }, { state: 'pending', untrusted: { name: 'lint' } }] },
      untrusted: {
        ...apiPr.untrusted,
        comments: [{ author: 'cy', createdAt: 'x', untrusted: { body: 'hi' } }],
        files: [{ path: 'a', additions: 3, deletions: 1 }, { path: 'b', additions: 2 }],
      },
    });
    expect(pr.state).toBe('MERGED');
    expect(pr.baseRefName).toBe('main');
    expect(pr.comments).toEqual([{ author: 'cy', createdAt: 'x', body: 'hi' }]);
    expect(pr.checks).toEqual([{ name: 'build', conclusion: 'failure' }, { name: 'lint', conclusion: 'pending' }]);
    expect([pr.additions, pr.deletions, pr.changedFiles]).toEqual([5, 1, 2]);
    expect(pr.body).toBe('');
  });
});

describe('repoFromRemote', () => {
  it.each([
    ['https://github.com/0snug0/helenite-extras.git', '0snug0/helenite-extras'],
    ['git@github.com:0snug0/helenite-extras.git', '0snug0/helenite-extras'],
    ['https://x-token@github.com/o/r', 'o/r'],
    ['ssh://git@github.com/o/r.git', 'o/r'],
  ])('reads %s', (url, repo) => expect(repoFromRemote(url)).toBe(repo));

  it('is null for another host', () => expect(repoFromRemote('https://gitlab.com/o/r.git')).toBeNull());
});

describe('withBinPaths', () => {
  it('appends the Homebrew folders once', () => {
    expect(withBinPaths('/usr/bin:/bin')).toBe('/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin');
    expect(withBinPaths(undefined)).toBe('/opt/homebrew/bin:/usr/local/bin:/usr/bin');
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
