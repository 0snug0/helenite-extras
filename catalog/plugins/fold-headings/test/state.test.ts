import { codeFolding } from '@codemirror/language';
import { EditorState, type TransactionSpec } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { allSections, foldedSections, foldSpec, keepFolds, pastSpec, revealSpec, sections, stayInHeading, unfoldSpec } from '../src/state';

const NOTE = '# Plan\n\nintro\n\n## One\n\nfirst\n\n### Deep\n\ndeep\n\n## Two\n\nsecond';

/** A tab: `next` stands for another note being put in it, with the folds it had. */
class Tab {
  next: string[] | null = null;
  state: EditorState;
  constructor(doc = NOTE) {
    this.state = EditorState.create({ doc, extensions: [codeFolding(), stayInHeading, keepFolds(() => this.next)] });
  }
  do(spec: TransactionSpec): this {
    this.state = this.state.update(spec).state;
    return this;
  }
  fold(...names: string[]): this {
    return this.do(foldSpec(this.state, sections(this.state.doc).filter((s) => names.includes(s.text))));
  }
  at(text: string): number {
    return this.state.doc.toString().indexOf(text);
  }
  write(doc: string): this {
    return this.do({ changes: { from: 0, to: this.state.doc.length, insert: doc } });
  }
  get folded(): string[] {
    return foldedSections(this.state).map((s) => s.text);
  }
}

describe('folding', () => {
  it('folds one inside another, and unfolds one', () => {
    const tab = new Tab().fold('One', 'Deep');
    expect(tab.folded).toEqual(['One', 'Deep']);
    tab.do(unfoldSpec(tab.state, [sections(tab.state.doc)[1]!]));
    expect(tab.folded).toEqual(['Deep']);
  });
  it('folds all but a single title, and unfolds all', () => {
    const tab = new Tab();
    tab.do(foldSpec(tab.state, allSections(tab.state)));
    expect(tab.folded).toEqual(['One', 'Deep', 'Two']);
    tab.do(unfoldSpec(tab.state));
    expect(tab.folded).toEqual([]);
  });
  it('takes the cursor out of what it hides', () => {
    const tab = new Tab();
    tab.do({ selection: { anchor: tab.at('deep') } }).fold('One');
    expect(tab.folded).toEqual(['One']);
    expect(tab.state.selection.main.head).toBe(tab.at('## One') + 6);
  });
});

describe('a note written from outside', () => {
  it('keeps the folds, by level, text and which one of that name', () => {
    const tab = new Tab().fold('One', 'Two').write(`${NOTE.replace('## One', 'more\n\n## New\n\nnew\n\n## One').replace('first', 'first, changed\n\nand longer')}\n\nend`);
    expect(tab.folded).toEqual(['One', 'Two']);
    expect(tab.state.sliceDoc(foldedSections(tab.state)[1]!.head)).toBe('\n\nsecond\n\nend');
  });
  it('keeps a fold when the change starts in the marks of its heading', () => {
    const tab = new Tab().fold('One');
    tab.do({ changes: { from: tab.at('## One') + 3, insert: 'New\n\nnew\n\n## ' } });
    expect(tab.folded).toEqual(['One']);
  });
  it('lets go of a section that is gone, renamed or empty', () => {
    expect(new Tab().fold('One', 'Two').write('# Plan\n\n## Won\n\nfirst\n\n## Two').folded).toEqual([]);
  });
});

describe('typing', () => {
  const type = { userEvent: 'input.type' };
  it('keeps a fold when its heading or the text around it changes', () => {
    const tab = new Tab().fold('One');
    tab.do({ changes: { from: tab.at('## One') + 6, insert: ' more' }, ...type }).do({ changes: { from: tab.at('intro'), insert: 'an ' }, ...type });
    expect(tab.folded).toEqual(['One more']);
    tab.do({ changes: { from: tab.at('## One'), insert: '#' }, ...type });
    expect(tab.folded).toEqual(['One more']);
  });
  it('opens a fold that is written in, at its end too', () => {
    const tab = new Tab().fold('Two');
    expect(tab.do({ changes: { from: tab.state.doc.length, insert: '!' }, ...type }).folded).toEqual([]);
    tab.fold('One');
    expect(tab.do({ changes: { from: tab.at('first'), insert: '!' }, userEvent: 'undo' }).folded).toEqual([]);
  });
  it('opens a fold when a line is added under its heading', () => {
    const tab = new Tab().fold('Two');
    const end = tab.at('## Two') + 6;
    tab.do({ changes: { from: end, insert: '\n' }, selection: { anchor: end + 1 }, ...type });
    expect(tab.folded).toEqual([]);
  });
});

describe('jumps', () => {
  it('opens every fold over a place, and no other', () => {
    const tab = new Tab().fold('One', 'Deep', 'Two');
    tab.do({ selection: { anchor: tab.at('deep') } });
    expect(tab.folded).toEqual(['Two']);
  });
  it('opens a fold for a match that ends where it does', () => {
    const tab = new Tab().fold('Two');
    tab.do({ selection: { anchor: tab.at('second'), head: tab.state.doc.length }, userEvent: 'select.search' });
    expect(tab.folded).toEqual([]);
  });
  it('leaves a folded heading closed when it is the target', () => {
    const tab = new Tab().fold('One', 'Deep');
    expect(revealSpec(tab.state, 4)).toBeNull();
    tab.do(revealSpec(tab.state, 8)!);
    expect(tab.folded).toEqual(['Deep']);
    expect(revealSpec(tab.state, 99)).toBeNull();
  });
});

describe('another note in the tab', () => {
  it('starts with the folds it had, not those of the one before', () => {
    const tab = new Tab().fold('One');
    tab.next = [];
    tab.write(NOTE);
    expect(tab.folded).toEqual([]);
    tab.next = ['0 2 Two'];
    tab.write(NOTE);
    expect(tab.folded).toEqual(['Two']);
  });
});

describe('the cursor at a folded heading', () => {
  const end = (tab: Tab) => tab.do({ selection: { anchor: tab.at('\n\n## Two') }, userEvent: 'select' });
  it('goes to the end of the heading, so typing adds to it', () => {
    const tab = end(new Tab().fold('One', 'Deep'));
    expect(tab.state.selection.main.head).toBe(tab.at('\n\nfirst'));
    expect(tab.folded).toEqual(['One', 'Deep']);
  });
  it('is left alone where nothing is folded', () => {
    const tab = end(new Tab());
    expect(tab.state.selection.main.head).toBe(tab.at('\n\n## Two'));
  });
  it('steps right past what is hidden', () => {
    const tab = end(new Tab().fold('One'));
    tab.do(pastSpec(tab.state)!);
    expect(tab.state.selection.main.head).toBe(tab.at('\n## Two'));
    expect(tab.folded).toEqual(['One']);
    expect(pastSpec(tab.state)).toBeNull();
  });
});

describe('typing by a folded heading', () => {
  const type = (tab: Tab, at: number, insert: string) => tab.do({ changes: { from: at, insert }, selection: { anchor: at + insert.length }, userEvent: 'input.type' });
  it('on the empty line under it opens it, as the text is now part of it', () => {
    const tab = new Tab().fold('One');
    expect(type(tab, tab.at('\n## Two'), 'x').folded).toEqual([]);
  });
  it('at the end of the heading keeps it folded, and a new line opens it', () => {
    const tab = new Tab().fold('One');
    expect(type(tab, tab.at('\n\nfirst'), 'x').folded).toEqual(['Onex']);
    expect(type(tab, tab.at('\n\nfirst'), '\n').folded).toEqual([]);
  });
});
