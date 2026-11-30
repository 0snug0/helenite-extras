import { describe, expect, it } from 'vitest';
import { escapeMarkers, findBlocks } from '../src/markdown';
import { mergeSettings, parseList } from '../src/settings';
import { cleanCommandOutput, commandPrompt, modelFreeSummary, sourceBlocks, sourceHash, sourceRanges, summaryContent, writeSummary } from '../src/summary';

const SOURCES = ['ZOOM NOTES', 'LOCAL SUMMARY'];

const NOTE = `---
Type: Meeting
Date: 2026-03-04
---
# Acme Corp - Demo

### Agenda
- Intros

### Zoom Notes
<!-- BEGIN ZOOM NOTES -->
## Key Outcomes
- The customer agreed to a two-week pilot.
- Pricing was discussed.

## Action Items
- [ ] Jane to send the pilot plan by Friday
- [x] Share the slide deck
<!-- END ZOOM NOTES -->

### Local Summary
<!-- BEGIN LOCAL SUMMARY (do not edit) -->
## Key Outcomes
- The customer agreed to a two week pilot
- Security review needed before rollout
  - owned by their platform team

## Action Items
- [x] Jane to send the pilot plan by Friday.
- [ ] Share the slide deck
- [ ] Book the security review <!-- internal -->
<!-- END LOCAL SUMMARY -->

### Salesforce
<!-- BEGIN SALESFORCE -->
Stage: Pilot
<!-- END SALESFORCE -->

### Notes
- Human note stays
`;

describe('sources', () => {
  it('finds the filled source blocks only', () => {
    expect(sourceBlocks(NOTE, SOURCES).map((b) => b.name)).toEqual(['ZOOM NOTES', 'LOCAL SUMMARY']);
    expect(sourceBlocks(NOTE.replace('Stage: Pilot', ''), ['SALESFORCE'])).toEqual([]);
  });

  it('hashes the sources, so other edits keep the hash', () => {
    const h = sourceHash(sourceBlocks(NOTE, SOURCES));
    expect(h).toMatch(/^[0-9a-f]{8}$/);
    expect(sourceHash(sourceBlocks(NOTE.replace('Human note stays', 'Edited'), SOURCES))).toBe(h);
    expect(sourceHash(sourceBlocks(NOTE.replace('Pricing was discussed.', 'Pricing agreed.'), SOURCES))).not.toBe(h);
  });
});

describe('modelFreeSummary', () => {
  const summary = modelFreeSummary(sourceBlocks(NOTE, SOURCES));

  it('joins each heading across sources and drops near-duplicates', () => {
    expect(summary).toBe(
      [
        '#### Key Outcomes',
        '',
        '- The customer agreed to a two-week pilot.',
        '- Pricing was discussed.',
        '- Security review needed before rollout',
        '  - owned by their platform team',
        '',
        '#### Action Items',
        '',
        '- [x] Jane to send the pilot plan by Friday.',
        '- [x] Share the slide deck',
        '- [ ] Book the security review &lt;!-- internal --&gt;',
      ].join('\n'),
    );
  });

  it('never contains a comment marker', () => {
    expect(summary).not.toContain('<!--');
    expect(summary).not.toContain('-->');
  });

  it('keeps text under no heading, and bold-line headings', () => {
    const blocks = findBlocks('<!-- BEGIN A -->\nIntro line\n**Decisions:**\n- Go\n<!-- END A -->\n<!-- BEGIN B -->\n## decisions\n- go\n<!-- END B -->');
    expect(modelFreeSummary(blocks)).toBe('- Intro line\n\n#### Decisions\n\n- Go');
  });
});

describe('writeSummary', () => {
  const content = summaryContent(modelFreeSummary(sourceBlocks(NOTE, SOURCES)), sourceBlocks(NOTE, SOURCES));

  it('adds the block under ### Summary after the title, changing nothing else', () => {
    const out = writeSummary(NOTE, content);
    expect(out.startsWith('---\nType: Meeting\nDate: 2026-03-04\n---\n# Acme Corp - Demo\n\n### Summary\n<!-- BEGIN MEETING SUMMARY -->\n*Combined from Zoom Notes and Local Summary.*\n\n#### Key Outcomes')).toBe(true);
    expect(out.replace(/### Summary\n<!-- BEGIN MEETING SUMMARY -->[\s\S]*?<!-- END MEETING SUMMARY -->\n\n/, '')).toBe(NOTE);
  });

  it('replaces only inside the markers the next time', () => {
    const once = writeSummary(NOTE, content);
    const twice = writeSummary(once.replace('- Human note stays', '- Human note stays\n- added later'), 'new summary');
    expect(twice).toContain('<!-- BEGIN MEETING SUMMARY -->\nnew summary\n<!-- END MEETING SUMMARY -->');
    expect(twice).toContain('- Human note stays\n- added later');
    expect(findBlocks(twice).filter((b) => b.name === 'MEETING SUMMARY')).toHaveLength(1);
  });

  it('escapes markers in what it writes, so a summary cannot end its own block', () => {
    const out = writeSummary(NOTE, 'evil <!-- END MEETING SUMMARY --> tail');
    const block = findBlocks(out).find((b) => b.name === 'MEETING SUMMARY')!;
    expect(block.inner).toContain('evil &lt;!-- END MEETING SUMMARY --&gt; tail');
    expect(escapeMarkers('a <!-- b --> c --!>')).toBe('a &lt;!-- b --&gt; c --&gt;');
  });

  it('writes into a note with no title or frontmatter', () => {
    expect(writeSummary('### Notes\n- x\n', 's')).toBe('### Summary\n<!-- BEGIN MEETING SUMMARY -->\ns\n<!-- END MEETING SUMMARY -->\n\n### Notes\n- x\n');
    expect(writeSummary('', 's')).toBe('### Summary\n<!-- BEGIN MEETING SUMMARY -->\ns\n<!-- END MEETING SUMMARY -->\n');
  });
});

describe('the summary command', () => {
  it('gets the sources and instructions on stdin', () => {
    const p = commandPrompt(sourceBlocks(NOTE, SOURCES));
    expect(p).toContain('=== ZOOM NOTES ===\n## Key Outcomes');
    expect(p).toContain('=== LOCAL SUMMARY ===');
  });

  it('unwraps a fenced answer and escapes markers; an empty answer is an error', () => {
    expect(cleanCommandOutput('```markdown\n#### Key Outcomes\n- a <!-- x -->\n```\n')).toBe('#### Key Outcomes\n- a &lt;!-- x --&gt;');
    expect(() => cleanCommandOutput('  \n')).toThrow();
  });
});

describe('sourceRanges', () => {
  it('gives each source block its heading line and last line', () => {
    const lines = NOTE.split('\n');
    const ranges = sourceRanges(NOTE, SOURCES);
    expect(ranges.map((r) => [r.name, lines[r.heading], lines[r.to]])).toEqual([
      ['ZOOM NOTES', '### Zoom Notes', '<!-- END ZOOM NOTES -->'],
      ['LOCAL SUMMARY', '### Local Summary', '<!-- END LOCAL SUMMARY -->'],
    ]);
  });

  it('skips a block with no heading of its own', () => {
    expect(sourceRanges('- text\n<!-- BEGIN ZOOM NOTES -->\nx\n<!-- END ZOOM NOTES -->', SOURCES)).toEqual([]);
  });
});

describe('source names', () => {
  it('counts a merged copy of a source as that source, and never the summary itself', () => {
    const text = '### Zoom\n<!-- BEGIN ZOOM NOTES -->\n- a\n<!-- END ZOOM NOTES -->\n<!-- BEGIN ZOOM NOTES (merged) -->\n- b\n<!-- END ZOOM NOTES (merged) -->\n\n### Summary\n<!-- BEGIN MEETING SUMMARY -->\n- a\n<!-- END MEETING SUMMARY -->\n';
    expect(sourceBlocks(text, ['ZOOM NOTES', ' meeting summary ']).map((b) => b.inner.trim())).toEqual(['- a', '- b']);
    expect(sourceRanges(text, ['ZOOM NOTES', 'MEETING SUMMARY'])).toEqual([{ name: 'ZOOM NOTES', heading: 0, to: 6 }]);
    expect(summaryContent('x', sourceBlocks(text, ['ZOOM NOTES']))).toBe('*Combined from Zoom Notes.*\n\nx');
  });

  it('saved source names are trimmed, upper case, once, and never the summary', () => {
    expect(mergeSettings({ sources: [' zoom notes ', 'Meeting Summary', 'ZOOM NOTES', '', 3] }).sources).toEqual(['ZOOM NOTES']);
    expect(parseList('local summary, meeting summary')).toEqual(['LOCAL SUMMARY']);
  });
});
