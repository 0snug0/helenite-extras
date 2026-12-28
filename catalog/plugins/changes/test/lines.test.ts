import { describe, expect, it } from 'vitest';
import { parseDiff, whole } from '../src/lines';

const head = 'diff --git a/a.ts b/a.ts\nindex 1..2 100644\n--- a/a.ts\n+++ b/a.ts\n';

describe('parseDiff', () => {
  it('shows what went and came, with the lines left out before, between and after', () => {
    const out = `${head}@@ -8,3 +8,4 @@ function save() {\n one\n-two\n+2\n+2b\n three\n@@ -20 +21 @@\n-x\n+y\n`;
    expect(parseDiff(out, 30)).toEqual([
      { kind: 'gap', count: 7 },
      { kind: 'same', text: 'one', n: 8 }, { kind: 'removed', text: 'two', n: 9 }, { kind: 'added', text: '2', n: 9 }, { kind: 'added', text: '2b', n: 10 }, { kind: 'same', text: 'three', n: 11 },
      { kind: 'gap', count: 9 },
      { kind: 'removed', text: 'x', n: 20 }, { kind: 'added', text: 'y', n: 21 },
      { kind: 'gap', count: 9 },
    ]);
  });

  it('counts the lines of a hunk, so text that looks like a header stays text', () => {
    const out = `${head}@@ -1,2 +1,2 @@\n--- a/old\n-@@ -1 +1 @@\n+++ b/new\n+diff --git a/x b/x\n`;
    expect(parseDiff(out, 2)).toEqual([
      { kind: 'removed', text: '-- a/old', n: 1 }, { kind: 'removed', text: '@@ -1 +1 @@', n: 2 },
      { kind: 'added', text: '++ b/new', n: 1 }, { kind: 'added', text: 'diff --git a/x b/x', n: 2 },
    ]);
  });

  it('places a hunk that only takes away or only adds', () => {
    expect(parseDiff(`${head}@@ -5,2 +4,0 @@\n-a\n-b\n`, 10)).toEqual([{ kind: 'gap', count: 4 }, { kind: 'removed', text: 'a', n: 5 }, { kind: 'removed', text: 'b', n: 6 }, { kind: 'gap', count: 6 }]);
    expect(parseDiff(`${head}@@ -0,0 +1 @@\n+a\n`, 1)).toEqual([{ kind: 'added', text: 'a', n: 1 }]);
    expect(parseDiff(`${head}@@ -1 +0,0 @@\n-a\n`, 0)).toEqual([{ kind: 'removed', text: 'a', n: 1 }]);
  });

  it('leaves out line ends and the note about a missing last one, and keeps blank lines', () => {
    expect(parseDiff(`${head}@@ -1,3 +1,3 @@\n a\r\n\n-b\n\\ No newline at end of file\n+c\r\n\\ No newline at end of file\n`, 3)).toEqual([
      { kind: 'same', text: 'a', n: 1 }, { kind: 'same', text: '', n: 2 }, { kind: 'removed', text: 'b', n: 3 }, { kind: 'added', text: 'c', n: 3 },
    ]);
  });

  it('has nothing for a change without lines, and null for a binary file', () => {
    expect(parseDiff('diff --git a/a b/b\nsimilarity index 100%\n', 9)).toEqual([]);
    expect(parseDiff('diff --git a/a b/a\nBinary files a/a and b/a differ\n', 0)).toBeNull();
  });

  it('numbers every line of a new and of a deleted file', () => {
    expect(whole('a\nb\n', 'added')).toEqual([{ kind: 'added', text: 'a', n: 1 }, { kind: 'added', text: 'b', n: 2 }]);
    expect(whole('a\n\nb', 'removed')).toEqual([{ kind: 'removed', text: 'a', n: 1 }, { kind: 'removed', text: '', n: 2 }, { kind: 'removed', text: 'b', n: 3 }]);
  });

  it('cuts a very long line', () => {
    const [line] = whole('x'.repeat(5000), 'added') as { text: string }[];
    expect(line!.text).toBe(`${'x'.repeat(2000)}… (3,000 more characters)`);
  });
});
