import { describe, expect, it } from 'vitest';
import { toggleChecklist } from '../src/checklist';
import { applyChanges, type Edit, type Selection } from '../src/edit';
import { toggleMark, type Mark } from '../src/inline';
import { insertLink, webAddress } from '../src/link';

/** `[` `]` would clash with markdown, so a selection is `«…»` and a cursor is `|`. */
function read(marked: string): { doc: string; selections: Selection[] } {
  const selections: Selection[] = [];
  let doc = '';
  let anchor = -1;
  for (const c of marked) {
    if (c === '|') selections.push({ anchor: doc.length, head: doc.length });
    else if (c === '«') anchor = doc.length;
    else if (c === '»') selections.push({ anchor, head: doc.length });
    else doc += c;
  }
  return { doc, selections };
}

function write(doc: string, edit: Edit): string {
  const out = applyChanges(doc, edit.changes);
  const marks = edit.selections.flatMap((s) =>
    s.anchor === s.head ? [[s.head, '|'] as const] : [[Math.min(s.anchor, s.head), '«'] as const, [Math.max(s.anchor, s.head), '»'] as const]);
  return marks.sort((a, b) => b[0] - a[0]).reduce((t, [at, sign]) => t.slice(0, at) + sign + t.slice(at), out);
}

const run = (mark: Mark) => (marked: string) => {
  const { doc, selections } = read(marked);
  return write(doc, toggleMark(doc, selections, mark));
};
const bold = run('bold');
const italic = run('italic');

describe('bold and italic', () => {
  it('wraps a selection, and takes the marks away again', () => {
    expect(bold('a «word» b')).toBe('a **«word»** b');
    expect(bold('a **«word»** b')).toBe('a «word» b');
    expect(bold('a «**word**» b')).toBe('a «word» b');
    expect(italic('a «word» b')).toBe('a *«word»* b');
  });
  it('takes the word at the cursor', () => {
    expect(bold('a wo|rd b')).toBe('a **wo|rd** b');
    expect(bold('a **wo|rd** b')).toBe('a wo|rd b');
    expect(bold('a word| b')).toBe('a **word|** b');
    expect(italic('don’|t')).toBe('*don’|t*');
  });
  it('makes an empty pair with no word, and takes it back', () => {
    expect(bold('a | b')).toBe('a **|** b');
    expect(bold('a **|** b')).toBe('a | b');
    expect(italic('a **|** b')).toBe('a ***|*** b');
    expect(italic('a ***|*** b')).toBe('a **|** b');
    expect(bold('- |')).toBe('- **|**');
  });
  it('works with marks inside the selection', () => {
    expect(bold('«a **b** c»')).toBe('**«a b c»**');
    expect(bold('«**a** and b»')).toBe('**«a and b»**');
    expect(bold('«**a** **b**»')).toBe('«a b»');
    expect(bold('**a** «b»')).toBe('**a** **«b»**');
    expect(bold('**a**«b»')).toBe('**a«b»**');
  });
  it('takes the whole marked stretch off from inside it', () => {
    expect(bold('**one «two» three**')).toBe('one «two» three');
  });
  it('keeps bold and italic apart', () => {
    expect(italic('**«a»**')).toBe('***«a»***');
    expect(bold('*«a»*')).toBe('***«a»***');
    expect(bold('***«a»***')).toBe('*«a»*');
    expect(italic('***«a»***')).toBe('**«a»**');
    expect(italic('«**a**»')).toBe('*«**a**»*');
    expect(bold('__«a»__')).toBe('«a»');
    expect(italic('_«a»_')).toBe('«a»');
  });
  it('leaves spaces outside', () => {
    expect(bold('a« word »b')).toBe('a **«word»** b');
  });
  it('crosses no other mark', () => {
    expect(bold('*one «two* three»')).toBe('***one «two* three»**');
    expect(bold('see [the «docs](u) now»')).toBe('see **[the «docs](u) now»**');
    expect(bold('a `co|de` b')).toBe('a **`co|de`** b');
  });
  it('marks each line after its signs', () => {
    expect(bold('«# Title\n- one\n\n1. [ ] two\n> three»')).toBe('# **«Title**\n- **one**\n\n1. [ ] **two**\n> **three»**');
    expect(bold('# **«Title**\n- **one»**')).toBe('# «Title\n- one»');
    expect(bold('«**one**\ntwo»')).toBe('«**one**\n**two»**');
    expect(bold('«one\n»two')).toBe('**«one»**\ntwo');
  });
  it('handles several cursors', () => {
    expect(bold('on|e tw|o')).toBe('**on|e** **tw|o**');
    expect(bold('o|n|e')).toBe('**o|n|e**');
    expect(bold('«one» and |')).toBe('**«one»** and **|**');
  });
});

describe('the other marks', () => {
  it('strikes, highlights and codes', () => {
    expect(run('strike')('«a»')).toBe('~~«a»~~');
    expect(run('strike')('~~«a»~~')).toBe('«a»');
    expect(run('highlight')('a ==|== b')).toBe('a | b');
    expect(run('highlight')('==wo|rd==')).toBe('wo|rd');
    expect(run('code')('«a`b»')).toBe('``«a`b»``');
    expect(run('code')('`a|b`')).toBe('a|b');
  });
});

describe('insert link', () => {
  const link = (marked: string, clip?: string) => {
    const { doc, selections } = read(marked);
    return write(doc, insertLink(doc, selections, clip));
  };
  it('puts the cursor where the writing is', () => {
    expect(link('see «docs» now')).toBe('see [docs](|) now');
    expect(link('see | now')).toBe('see [|]() now');
    expect(link('see «docs» now', 'https://a.test/x\n')).toBe('see [docs](https://a.test/x)| now');
    expect(link('|', 'https://a.test')).toBe('[|](https://a.test)');
    expect(link('«https://a.test»')).toBe('[|](https://a.test)');
  });
  it('takes a link off again', () => {
    expect(link('see [do|cs](u) now')).toBe('see do|cs now');
    expect(link('see [«docs»](u)')).toBe('see «docs»');
  });
  it('links each line and each cursor', () => {
    expect(link('«- one\n- two»')).toBe('- [one](|)\n- [two](|)');
    expect(link('x | and |')).toBe('x [|]() and [|]()');
  });
  it('takes only a single web address from the clipboard', () => {
    expect(webAddress('http://a.test')).toBe('http://a.test');
    for (const no of ['', 'word', 'https://a.test and more', 'file:///x', 'https://a.test\nhttps://b.test']) expect(webAddress(no)).toBeNull();
    expect(link('«a»', 'https://a.test/x)')).toBe('[a](https://a.test/x%29)|');
  });
});

describe('checkbox', () => {
  const box = (marked: string) => {
    const { doc, selections } = read(marked);
    return write(doc, toggleChecklist(doc, selections));
  };
  it('goes box, tick, box', () => {
    expect(box('mi|lk')).toBe('- [ ] mi|lk');
    expect(box('- mi|lk')).toBe('- [ ] mi|lk');
    expect(box('- [ ] mi|lk')).toBe('- [x] mi|lk');
    expect(box('- [x] mi|lk')).toBe('- [ ] mi|lk');
    expect(box('|')).toBe('- [ ] |');
    expect(box('  2. a|')).toBe('  2. [ ] a|');
  });
  it('brings several lines into step', () => {
    expect(box('«- [x] a\n\nb»')).toBe('«- [x] a\n\n- [ ] b»');
    expect(box('«- [x] a\n- [ ] b»')).toBe('«- [x] a\n- [x] b»');
  });
});
