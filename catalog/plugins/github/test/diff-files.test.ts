import { describe, expect, it } from 'vitest';
import { parseDiff } from '../../changes/src/lines';
import { cutDiff, unquote } from '../src/diff-files';
import { toPullDetail, type PullFile } from '../src/parse';

const file = (path: string, status = 'modified'): PullFile => ({ path, status, additions: 1, deletions: 1 });
const changed = (p: string, hunk = '@@ -1 +1 @@\n-a\n+b\n') => `diff --git a/${p} b/${p}\nindex 1..2 100644\n--- a/${p}${p.includes(' ') ? '\t' : ''}\n+++ b/${p}${p.includes(' ') ? '\t' : ''}\n${hunk}`;

describe('cutDiff', () => {
  it('gives each file its own part: new, changed, deleted, renamed, spaces and not text', () => {
    const diff =
      'diff --git a/new.ts b/new.ts\nnew file mode 100644\nindex 0..1\n--- /dev/null\n+++ b/new.ts\n@@ -0,0 +1 @@\n+hi\n' +
      changed('src/a.ts') +
      'diff --git a/old.ts b/old.ts\ndeleted file mode 100644\nindex 1..0\n--- a/old.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-bye\n' +
      'diff --git a/was.ts b/now.ts\nsimilarity index 100%\nrename from was.ts\nrename to now.ts\n' +
      changed('my notes/a b.md') +
      'diff --git a/pic a.png b/pic a.png\nindex 1..2 100644\nBinary files a/pic a.png and b/pic a.png differ\n' +
      'diff --git a/empty b/empty\nnew file mode 100644\nindex 0..1\n';
    const names = ['new.ts', 'src/a.ts', 'old.ts', 'now.ts', 'my notes/a b.md', 'pic a.png', 'empty'];
    const parts = cutDiff(diff, names.map((n) => file(n)), false);
    expect([...parts.keys()]).toEqual(names);
    expect(parts.get('pic a.png')).toEqual({ is: 'binary' });
    expect(parts.get('now.ts')).toMatchObject({ is: 'text', from: 'was.ts' });
    const lines = (name: string) => {
      const p = parts.get(name);
      return p?.is === 'text' ? parseDiff(p.diff, 0)?.map((l) => (l.kind === 'gap' ? 'gap' : `${l.kind} ${l.text}`)) : p;
    };
    expect(lines('new.ts')).toEqual(['added hi']);
    expect(lines('src/a.ts')).toEqual(['removed a', 'added b']);
    expect(lines('old.ts')).toEqual(['removed bye']);
    expect(lines('now.ts')).toEqual([]);
    expect(lines('my notes/a b.md')).toEqual(['removed a', 'added b']);
    expect(lines('empty')).toEqual([]);
  });

  it('keeps a removed line that starts with "-- ", and lines that look like a head', () => {
    const diff = changed('q.sql', '@@ -1,3 +1,1 @@\n--- a comment\n-rename to other\n-Binary files a and b differ\n+b\n');
    const part = cutDiff(diff, [file('q.sql')], false).get('q.sql');
    expect(part?.is).toBe('text');
    if (part?.is !== 'text') return;
    expect(parseDiff(part.diff, 0)).toMatchObject([{ kind: 'removed', text: '-- a comment' }, { text: 'rename to other' }, { text: 'Binary files a and b differ' }, { kind: 'added' }]);
  });

  it('draws no gap after the last hunk', () => {
    expect(parseDiff(changed('a', '@@ -10 +10 @@\n-a\n+b\n'), 0)?.map((l) => l.kind)).toEqual(['gap', 'removed', 'added']);
  });

  it('calls the file it was cut off in, and every later one, too large', () => {
    const diff = changed('a') + 'diff --git a/b b/b\nindex 1..2\n--- a/b\n+++ b/b\n@@ -1,9 +1,9 @@\n-x';
    const parts = cutDiff(diff, [file('a'), file('b'), file('c')], true);
    expect([...'abc'].map((n) => parts.get(n)?.is)).toEqual(['text', 'cut', 'cut']);
    expect(cutDiff(changed('a') + 'diff --g', [file('a')], true).get('a')?.is).toBe('cut');
    expect(cutDiff('', [file('a')], true).get('a')?.is).toBe('cut');
  });

  it('reads a quoted name', () => {
    expect(unquote('"b/caf\\303\\251 \\"x\\".md"')).toBe('b/café "x".md');
    const diff = 'diff --git "a/caf\\303\\251.md" "b/caf\\303\\251.md"\nindex 1..2\n--- "a/caf\\303\\251.md"\n+++ "b/caf\\303\\251.md"\n@@ -1 +1 @@\n-a\n+b\n';
    expect(cutDiff(diff, [file('café.md')], false).get('café.md')?.is).toBe('text');
  });
});

describe('toPullDetail', () => {
  it('keeps the files and the text of their changes', () => {
    const pr = toPullDetail({
      number: 1, state: 'open', draft: false, author: 'sam', base: 'main', updatedAt: '', url: '',
      untrusted: { title: 't', head: 'h', files: [{ path: 'a', status: 'added', additions: 2, deletions: 0 }], diff: 'x', diffTruncated: true },
    });
    expect(pr).toMatchObject({ files: [{ path: 'a', status: 'added', additions: 2, deletions: 0 }], diff: 'x', diffTruncated: true, changedFiles: 1 });
  });
});
