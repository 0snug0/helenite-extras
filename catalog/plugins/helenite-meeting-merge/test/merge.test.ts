import { describe, expect, it } from 'vitest';
import { findBlocks, joinSections, splitFrontmatter, splitSections } from '../src/markdown';
import { chooseSurvivor, mergeBodies, mergeFrontmatter, rebaseLinks, relativePath, rewriteLinks } from '../src/merge';

const CAL = `# Acme Corp - Demo

### Agenda
- Intros
- Product tour

### Notes
- They run 40 clusters

### Salesforce
<!-- BEGIN SALESFORCE -->
Opportunity: Expansion
<!-- END SALESFORCE -->

### Zoom Notes
<!-- BEGIN ZOOM NOTES -->
<!-- END ZOOM NOTES -->
`;

const LOCAL = `# Acme <> Corp - Demo

### Notes
- They run 40 clusters
- Security team joins next call

### Local Summary
<!-- BEGIN LOCAL SUMMARY (do not edit, regenerated) -->
## Key Outcomes
- Tour went well
### Notes
- not a real heading of the note
<!-- END LOCAL SUMMARY -->

### Zoom Notes
<!-- BEGIN ZOOM NOTES -->
## Key Outcomes
- Demo landed
<!-- END ZOOM NOTES -->

### Follow ups
- Send pricing
`;

describe('marker blocks and sections', () => {
  it('finds blocks, with a note after the BEGIN name', () => {
    const blocks = findBlocks(LOCAL);
    expect(blocks.map((b) => b.name)).toEqual(['LOCAL SUMMARY', 'ZOOM NOTES']);
    expect(blocks[0].inner).toContain('## Key Outcomes');
  });

  it('reads an END marker with text after its name, but not one of a longer name', () => {
    const b = findBlocks('<!-- BEGIN ZOOM NOTES (auto) -->\nx\n<!-- END ZOOM NOTES (auto) -->');
    expect(b.map((x) => [x.name, x.inner, x.merged])).toEqual([['ZOOM NOTES', '\nx\n', false]]);
    expect(findBlocks('<!-- BEGIN ZOOM -->\nx\n<!-- END ZOOM NOTES -->')).toEqual([]);
    expect(findBlocks('<!-- BEGIN ZOOM NOTES (merged) -->\nx\n<!-- END ZOOM NOTES (merged) -->')[0].merged).toBe(true);
  });

  it('ignores a BEGIN without its END', () => {
    expect(findBlocks('<!-- BEGIN ZOOM NOTES -->\nhalf written')).toEqual([]);
  });

  it('does not cut sections at headings inside blocks or code fences', () => {
    const s = splitSections(LOCAL);
    expect(s.map((x) => x.heading?.trim() ?? null)).toEqual([null, '### Notes', '### Local Summary', '### Zoom Notes', '### Follow ups']);
    const fenced = 'x\n```md\n## not a heading\n```\n## Real\ny';
    expect(splitSections(fenced).map((x) => x.heading)).toEqual([null, '## Real\n']);
    expect(joinSections(splitSections(LOCAL))).toBe(LOCAL);
    expect(joinSections(splitSections(fenced))).toBe(fenced);
  });

  it('splits off frontmatter', () => {
    expect(splitFrontmatter('---\na: 1\n---\nbody')).toEqual({ frontmatter: '---\na: 1\n---\n', body: 'body' });
    expect(splitFrontmatter('no fm')).toEqual({ frontmatter: '', body: 'no fm' });
  });
});

describe('chooseSurvivor', () => {
  const n = (path: string, eventId: string, attendees: string[], ctime: number) => ({ path, eventId, attendees, ctime });
  it('prefers an event id, then more attendees, then the older note', () => {
    expect(chooseSurvivor(n('a', '', ['x', 'y'], 1), n('b', 'e', [], 2)).survivor.path).toBe('b');
    expect(chooseSurvivor(n('a', '', ['x'], 1), n('b', '', ['x', 'y'], 2)).survivor.path).toBe('b');
    expect(chooseSurvivor(n('a', '', [], 5), n('b', '', [], 2)).survivor.path).toBe('b');
    expect(chooseSurvivor(n('b', '', [], 0), n('a', '', [], 0)).survivor.path).toBe('a');
  });
});

describe('mergeFrontmatter', () => {
  it('keeps the survivor on conflict, fills gaps and joins lists', () => {
    const out = mergeFrontmatter(
      { Type: 'Meeting', 'Event-id': 'e1', Alias: 'Acme Corp - Demo', Attendees: ['[[Jane Roe]]', 'Sam'], Start: '' },
      { Type: 'Meeting', 'Event-id': '', Alias: 'Acme <> Corp - Demo', Attendees: ['[[jane roe]]', '[[Lee]]'], Start: '09:00', End: '10:00' },
    );
    expect(out).toEqual({
      Type: 'Meeting',
      'Event-id': 'e1',
      Alias: 'Acme Corp - Demo',
      Attendees: ['[[Jane Roe]]', 'Sam', '[[Lee]]'],
      Start: '09:00',
      End: '10:00',
    });
  });
});

describe('mergeBodies', () => {
  const merged = mergeBodies(CAL, LOCAL);

  it('keeps every human-written line of both notes, once', () => {
    for (const line of ['- Intros', '- Product tour', '- They run 40 clusters', '- Security team joins next call', '- Send pricing']) {
      expect(merged.split('\n').filter((l) => l === line)).toHaveLength(1);
    }
    expect(merged).toContain('### Notes\n- They run 40 clusters\n- Security team joins next call\n\n### Salesforce');
    expect(merged.trimEnd().endsWith('### Follow ups\n- Send pricing')).toBe(true);
  });

  it('keeps the survivor title only', () => {
    expect(merged.startsWith('# Acme Corp - Demo\n')).toBe(true);
    expect(merged).not.toContain('# Acme <> Corp');
  });

  it('fills an empty block from the other note and adds blocks only the other has', () => {
    const blocks = findBlocks(merged);
    expect(blocks.map((b) => b.name)).toEqual(['SALESFORCE', 'ZOOM NOTES', 'LOCAL SUMMARY']);
    expect(blocks[1].inner).toContain('- Demo landed');
    // The block came over whole, its own headings included.
    expect(merged).toContain('<!-- BEGIN LOCAL SUMMARY (do not edit, regenerated) -->\n## Key Outcomes\n- Tour went well\n### Notes\n- not a real heading of the note\n<!-- END LOCAL SUMMARY -->');
  });

  it('keeps both of two different filled blocks: the other as a merged block under the same heading', () => {
    const a = '### Zoom Notes\n<!-- BEGIN ZOOM NOTES -->\n- only the survivor says this\n<!-- END ZOOM NOTES -->\n\n### Notes\n- n\n';
    const b = '### Zoom Notes\n<!-- BEGIN ZOOM NOTES -->\n- a longer version of it, from the other note\n<!-- END ZOOM NOTES -->\n';
    const once = mergeBodies(a, b);
    expect(once).toBe(
      '### Zoom Notes\n<!-- BEGIN ZOOM NOTES -->\n- only the survivor says this\n<!-- END ZOOM NOTES -->\n' +
        '<!-- BEGIN ZOOM NOTES (merged) -->\n- a longer version of it, from the other note\n<!-- END ZOOM NOTES (merged) -->\n\n### Notes\n- n\n',
    );
    expect(findBlocks(once).map((x) => x.name)).toEqual(['ZOOM NOTES', 'ZOOM NOTES']);
    // The same content twice is kept once, and merging again adds nothing.
    expect(mergeBodies(a, a)).toBe(a);
    expect(mergeBodies(once, b)).toBe(once);
  });

  it('adds whole list items (with their sub-items) and whole tables the survivor lacks, repeats included', () => {
    const s = '### Notes\n- Pricing\n  - $10\n- Same\n  - kid\n\n| a | b |\n| - | - |\n| 1 | 2 |\n';
    const l = '### Notes\n- Same\n  - kid\n- Pricing\n  - $20\n- Next\n  - Next\n\n| a | b |\n| - | - |\n| 1 | 3 |\n\n- x\n- x\n';
    expect(mergeBodies(s, l)).toBe(`${s}- Pricing\n  - $20\n- Next\n  - Next\n\n| a | b |\n| - | - |\n| 1 | 3 |\n\n- x\n- x\n`);
    expect(mergeBodies(l, l)).toBe(l);
  });

  it('merging a note into itself changes nothing', () => {
    expect(mergeBodies(LOCAL, LOCAL)).toBe(LOCAL);
  });

  it('keeps a code fence whole', () => {
    const out = mergeBodies('### Notes\n- a\n', '### Notes\n```\n- a\n```\n');
    expect(out).toBe('### Notes\n- a\n```\n- a\n```\n');
  });

  it('adds a section to a note without a trailing line break', () => {
    expect(mergeBodies('### Agenda\n- x', '### Notes\n- y')).toBe('### Agenda\n- x\n\n### Notes\n- y\n');
  });
});

describe('rewriteLinks', () => {
  const isLoser = (t: string) => ['old meeting', 'meetings/old meeting'].includes(t.replace(/\.md$/i, '').toLowerCase());
  const to = { wiki: 'New Meeting', markdown: 'Meetings/New Meeting.md' };

  it('repoints wikilinks, embeds and markdown links, keeping headings and aliases', () => {
    const text = [
      'See [[Old Meeting]], [[Meetings/Old Meeting#Notes|the call]], ![[Old Meeting]] and [[Other]].',
      'Also [here](Meetings/Old%20Meeting.md#Agenda), [web](https://x.test/Old%20Meeting.md) and [o](<Meetings/Old Meeting.md>).',
      'Attendee: "[[Old Meeting|x]]"',
    ].join('\n');
    expect(rewriteLinks(text, isLoser, to)).toBe(
      [
        'See [[New Meeting]], [[New Meeting#Notes|the call]], ![[New Meeting]] and [[Other]].',
        'Also [here](Meetings/New%20Meeting.md#Agenda), [web](https://x.test/Old%20Meeting.md) and [o](<Meetings/New Meeting.md>).',
        'Attendee: "[[New Meeting|x]]"',
      ].join('\n'),
    );
  });

  it('repoints a wikilink with an escaped pipe, as in a table', () => {
    expect(rewriteLinks('| [[Old Meeting\\|x]] | [[Old Meeting#Notes\\|y]] |', isLoser, to)).toBe('| [[New Meeting\\|x]] | [[New Meeting#Notes\\|y]] |');
  });

  it('leaves links in inline code and code fences alone', () => {
    const text = '`[[Old Meeting]]` and [[Old Meeting]] and ``a`[[Old Meeting]]``\n```\n[[Old Meeting]] [a](Old%20Meeting.md)\n```\n[b](Old%20Meeting.md)\n';
    expect(rewriteLinks(text, isLoser, to)).toBe(
      '`[[Old Meeting]]` and [[New Meeting]] and ``a`[[Old Meeting]]``\n```\n[[Old Meeting]] [a](Old%20Meeting.md)\n```\n[b](Meetings/New%20Meeting.md)\n',
    );
  });
});

describe('rebaseLinks', () => {
  it('gives the path from one note to a file', () => {
    expect(relativePath('Meetings/A.md', 'Meetings/img/a.png')).toBe('img/a.png');
    expect(relativePath('Calendar/2026/A.md', 'Meetings/img/a b.png')).toBe('../../Meetings/img/a b.png');
    expect(relativePath('A.md', 'Meetings/x.md')).toBe('Meetings/x.md');
  });

  it('rewrites markdown links and embeds the map knows, outside code', () => {
    const map = (p: string) => (p === 'img/a b.png' ? '../Meetings/img/a b.png' : p === 'x.md' ? '../Meetings/x.md' : null);
    const text = '![](img/a%20b.png) [x](<x.md#h>) [w](https://e.test/x.md) [n](none.md) `![](img/a%20b.png)`\n';
    expect(rebaseLinks(text, map)).toBe('![](../Meetings/img/a%20b.png) [x](<../Meetings/x.md#h>) [w](https://e.test/x.md) [n](none.md) `![](img/a%20b.png)`\n');
  });
});
