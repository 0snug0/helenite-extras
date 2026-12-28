import { describe, expect, it } from 'vitest';
import { addFinished, names, type NoteGroup } from '../src/note';

const trips = (...ids: string[]): NoteGroup[] => [{ project: 'Trips', tickets: ids.map((id) => ({ id, title: `Title ${id}` })) }];

describe('addFinished', () => {
  it('writes the list into an empty note', () => {
    expect(addFinished('', trips('TRIPS-1'))).toEqual({ text: '## Finished\n\n- **Trips**\n\t- TRIPS-1 Title TRIPS-1\n', added: 1 });
  });

  it('appends after the text that is there, unchanged', () => {
    const before = '# Wed\n\nMy own line.  \n';
    const after = addFinished(before, trips('TRIPS-1')).text;
    expect(after.startsWith('# Wed\n\nMy own line.  \n\n## Finished\n')).toBe(true);
  });

  it('adds only the tickets the note does not name yet, to their project', () => {
    const first = addFinished('Notes\n', trips('TRIPS-1')).text;
    const again = addFinished(first, trips('TRIPS-1'));
    expect(again).toEqual({ text: first, added: 0 });
    const more = addFinished(`${first}\n## Later\n\ntext\n`, [...trips('TRIPS-2', 'TRIPS-1'), { project: 'Garden', tickets: [{ id: 'GARDEN-1', title: 'Seeds' }] }]);
    expect(more.added).toBe(2);
    expect(more.text).toBe('Notes\n\n## Finished\n\n- **Trips**\n\t- TRIPS-1 Title TRIPS-1\n\t- TRIPS-2 Title TRIPS-2\n- **Garden**\n\t- GARDEN-1 Seeds\n\n## Later\n\ntext\n');
  });

  it('fills an empty Finished heading from a template, and keeps what follows', () => {
    const out = addFinished('## Finished\n\n## Tomorrow\n', trips('TRIPS-1')).text;
    expect(out).toBe('## Finished\n\n- **Trips**\n\t- TRIPS-1 Title TRIPS-1\n\n## Tomorrow\n');
  });

  it('ignores a Finished heading in code', () => {
    const before = '```\n## Finished\n```\n';
    expect(addFinished(before, trips('TRIPS-1')).text).toBe('```\n## Finished\n```\n\n## Finished\n\n- **Trips**\n\t- TRIPS-1 Title TRIPS-1\n');
  });

  it('keeps Windows line ends', () => {
    expect(addFinished('a\r\n', trips('TRIPS-1')).text).toBe('a\r\n\r\n## Finished\r\n\r\n- **Trips**\r\n\t- TRIPS-1 Title TRIPS-1\r\n');
  });

  it('does not take TRIPS-3 for TRIPS-31', () => {
    expect(names('- TRIPS-31 Maps', 'TRIPS-3')).toBe(false);
    expect(names('see TRIPS-3.', 'TRIPS-3')).toBe(true);
    expect(addFinished('TRIPS-31\n', trips('TRIPS-3')).added).toBe(1);
  });

  it('keeps a title from making links, tags or HTML', () => {
    const out = addFinished('', [{ project: 'P', tickets: [{ id: 'P-1', title: 'Show [[a]] and #tag <b> %%x\nnext' }] }]).text;
    expect(out).toContain('- P-1 Show \\[\\[a]] and \\#tag \\<b> \\%%x next');
  });
});
