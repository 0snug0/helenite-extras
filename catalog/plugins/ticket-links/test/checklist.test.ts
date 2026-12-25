import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUTTON, Checklist, type Host, type Note } from '../src/checklist';
import { locate, openText, subPoints, ticketPrompt, writeIds } from '../src/tasks';
import { askTicket } from '../src/ticket';

describe('openText', () => {
  it('reads open lines only, without the block id', () => {
    expect(openText('- [ ] Buy seeds')).toBe('Buy seeds');
    expect(openText('\t2) [ ] Buy **seeds** ^a-1  ')).toBe('Buy **seeds**');
    expect(openText('> - [ ] In a callout\r')).toBe('In a callout');
    for (const line of ['- [x] Done', '- [/] Half', '- [ ] ', '- [ ]', '- [ ] ^abc', '- Plain', 'Text', undefined]) expect(openText(line), line).toBeNull();
  });
});

describe('ticketPrompt', () => {
  const lines = ['# Plan', '- [ ] One ^x', '    - why', '      - deeper', '', '    more', '- [ ] Two', '', 'After'];

  it('leads with the line, then its sub-points, then where it is from', () => {
    expect(ticketPrompt({ index: 1, lines }, 'Plans/Garden.md', 'Plan')).toBe('One\n\n- why\n  - deeper\n\nmore\n\nFrom the checklist in `Plans/Garden.md`, under "Plan".');
    expect(ticketPrompt({ index: 6, lines }, 'Garden.md')).toBe('Two\n\nFrom the checklist in `Garden.md`.');
  });

  it('reads sub-points in a callout', () => {
    expect(subPoints({ index: 0, lines: ['> - [ ] One', '>   - why', '> - [ ] Two'] })).toBe('- why');
  });
});

describe('writeIds', () => {
  const at = (note: string, index: number) => ({ index, lines: note.split('\n') });

  it('writes at the end of the same line, with commas, before a block id and trailing space', () => {
    expect(writeIds('a\n- [ ] One\nb', at('a\n- [ ] One\nb', 1), ['G-1', 'G-2'])).toBe('a\n- [ ] One G-1, G-2\nb');
    expect(writeIds('- [ ] One ^abc', at('- [ ] One ^abc', 0), ['G-1'])).toBe('- [ ] One G-1 ^abc');
    expect(writeIds('- [ ] One  \r\nb', at('- [ ] One  \r\nb', 0), ['G-1'])).toBe('- [ ] One G-1  \r\nb');
  });

  it('follows the line when it moved, and writes nothing when it changed', () => {
    const drawn = at('- [ ] One\n- [ ] Two', 1);
    expect(writeIds('new\n- [ ] One\n- [ ] Two', drawn, ['G-1'])).toBe('new\n- [ ] One\n- [ ] Two G-1');
    expect(writeIds('- [ ] One\n- [x] Two', drawn, ['G-1'])).toBeNull();
    expect(writeIds('', drawn, ['G-1'])).toBeNull();
  });

  it('keeps two equal lines apart, or writes nothing', () => {
    const drawn = at('- [ ] Same\n- [ ] Same\nend', 1);
    expect(locate(['- [ ] Same', '- [ ] Same', 'edited'], drawn)).toBe(1);
    // One line in above them: the first now stands where the second was.
    expect(locate(['new', '- [ ] Same', '- [ ] Same', 'end'], drawn)).toBe(-1);
    // Its twin got a ticket first.
    expect(locate(['- [ ] Same G-1', '- [ ] Same', 'end'], drawn)).toBe(1);
  });
});

describe('askTicket', () => {
  it('opens the dialog, and waits for a draft', async () => {
    const newTicket = vi.fn(async (..._: unknown[]): Promise<unknown> => ({ ids: ['G-1'], later: null }));
    expect(await askTicket({ newTicket }, 'text')).toEqual(['G-1']);
    expect(newTicket.mock.calls[0]).toEqual([undefined, 'text']);
    newTicket.mockResolvedValue({ ids: [], later: Promise.resolve(['G-2', 'G-3']) });
    expect(await askTicket({ newTicket }, 'text')).toEqual(['G-2', 'G-3']);
    newTicket.mockResolvedValue(null);
    expect(await askTicket({ newTicket }, 'text')).toEqual([]);
  });

  it('throws on anything else', async () => {
    await expect(askTicket(null, 'text')).rejects.toThrow('Turn on');
    await expect(askTicket({ newTicket: async () => ({ id: 'G-1' }) }, 'text')).rejects.toThrow('has changed');
  });
});

const NOTE = ['# Plan', '', '- [ ] One', '  - [ ] Inner', '- [x] Ticked', '- [ ] Has G-9', '- [ ] Two'].join('\n');
/** As Helenite draws it: `data-line` counts from the section, here line 2. */
const HTML = '<ul class="contains-task-list"><li class="task-list-item" data-line="0"><input type="checkbox">One<ul><li class="task-list-item" data-line="1"><input type="checkbox">Inner</li></ul></li>'
  + '<li class="task-list-item is-checked" data-line="2"><input type="checkbox" checked>Ticked</li><li class="task-list-item" data-line="3"><input type="checkbox">Has G-9</li><li class="task-list-item" data-line="4"><input type="checkbox">Two</li></ul>';

describe('Checklist', () => {
  let text: string;
  let on: boolean;
  let gone: boolean;
  let said: string[];
  let answer: (ids: string[]) => void;
  let note: Note;
  let list: Checklist;
  let ask: ReturnType<typeof vi.fn<Host['ask']>>;

  const draw = (html = HTML, lineStart = 2) => {
    const el = document.createElement('div');
    el.innerHTML = html;
    document.body.replaceChildren(el);
    list.drawn(el, note, { text, lineStart });
    return el;
  };
  const buttons = () => Array.from(document.querySelectorAll<HTMLElement>(`.${BUTTON}`));
  const lines = () => buttons().map((b) => `${b.parentElement!.dataset.line} ${b.dataset.state}`);
  const finish = async (ids: string[]) => { answer(ids); await new Promise((r) => setTimeout(r)); };

  beforeEach(() => {
    text = NOTE; on = true; gone = false; said = [];
    note = { path: 'Plans/Garden.md' };
    ask = vi.fn<Host['ask']>(() => new Promise((r) => { answer = r; }));
    list = new Checklist({
      ready: () => on, exists: (id) => id === 'G-9', ask, heading: () => 'Plan',
      process: async (_, change) => { if (!gone) text = change(text); return !gone; },
      button: (parent, _busy, press) => { const b = document.createElement('button'); b.onclick = press; parent.append(b); return b; },
      say: (m) => said.push(m),
    });
  });

  it('marks open lines with no ticket, nested ones too, right after the box', () => {
    draw();
    expect(lines()).toEqual(['0 idle', '1 idle', '4 idle']);
    expect(buttons().every((b) => b.previousElementSibling?.tagName === 'INPUT')).toBe(true);
  });

  it('draws none with the queue off, and comes and goes with it', () => {
    on = false;
    draw();
    expect(lines()).toEqual([]);
    on = true;
    list.update(document);
    expect(lines()).toHaveLength(3);
    on = false;
    list.update(document);
    expect(lines()).toEqual([]);
  });

  it('leaves the lines of an embedded note to its own drawing', () => {
    draw(`<div class="internal-embed">${HTML}</div>`);
    expect(lines()).toEqual([]);
  });

  it('writes the id on the line, busy meanwhile and after the note is drawn again', async () => {
    draw();
    buttons()[0].click();
    expect(ask.mock.calls[0][0]).toBe('One\n\n- [ ] Inner\n\nFrom the checklist in `Plans/Garden.md`, under "Plan".');
    expect(lines()).toEqual(['0 busy', '1 idle', '4 idle']);
    buttons()[0].click();
    expect(ask).toHaveBeenCalledTimes(1);
    text = `Intro\n${text}`;
    draw(HTML, 3);
    expect(lines()).toEqual(['0 busy', '1 idle', '4 idle']);
    await finish(['G-1']);
    expect(text.split('\n')[3]).toBe('- [ ] One G-1');
    draw(HTML, 3);
    expect(lines()).toEqual(['1 idle', '4 idle']);
    expect(said).toEqual([]);
  });

  it('changes nothing when the dialog is closed', async () => {
    draw();
    buttons()[0].click();
    await finish([]);
    expect(text).toBe(NOTE);
    expect(lines()).toEqual(['0 idle', '1 idle', '4 idle']);
    expect(said).toEqual([]);
  });

  it('gives the id in a notice when the line changed or the note is gone', async () => {
    draw();
    buttons()[2].click();
    note.path = 'Plans/Renamed.md';
    text = text.replace('Two', 'Two more');
    await finish(['G-1']);
    expect(text).not.toContain('G-1');
    expect(said).toEqual(['G-1 was added. The line in Renamed has changed, so nothing was written there.']);
    buttons()[0].click();
    gone = true;
    await finish(['G-2', 'G-3']);
    expect(said[1]).toBe('G-2, G-3 were added, but Renamed is gone.');
  });

  it('writes nothing once the plugin is off', async () => {
    draw();
    buttons()[0].click();
    list.stop([document]);
    expect(buttons()).toEqual([]);
    await finish(['G-1']);
    expect(text).toBe(NOTE);
  });
});
