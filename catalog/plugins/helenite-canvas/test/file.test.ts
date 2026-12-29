import { describe, expect, it } from 'vitest';
import { appBlock, appIn, cards, drawable, lines, parse, serialize, setTask, Unreadable } from '../src/format';
import { addCard, addLine, movesWith, patchCard, remove, renameFile } from '../src/edit';

const FILE = `{
	"nodes":[
		{"id":"g","type":"group","x":-20,"y":-20,"width":400,"height":300,"label":"Before we go","color":"4"},
		{"id":"a","type":"file","file":"Trips/Japan.md","subpath":"#Rail","x":0,"y":0,"width":250,"height":60},
		{"id":"b","type":"text","text":"**Hi**\\n- [ ] é","x":0,"y":100,"width":250,"height":60,"styleAttributes":{"shape":"pill"}},
		{"id":"z","type":"hologram","depth":3,"x":600,"y":0,"width":10,"height":10},
		"not a card",
		{"type":"text","text":"no id"}
	],
	"edges":[
		{"id":"e","fromNode":"a","fromSide":"bottom","toNode":"b","toSide":"top","toEnd":"none","weight":2},
		{"id":"f","fromNode":"b","toNode":"z"}
	],
	"metadata":{"version":"1.0-1.0","frontmatter":{}}
}`;

describe('the file', () => {
  it('comes back as it was, unknown cards, lines and fields too', () => {
    expect(serialize(parse(FILE))).toBe(FILE);
  });

  it('keeps what it does not know when a card is changed', () => {
    const out = JSON.parse(serialize(patchCard(parse(FILE), 'b', { x: 5 })));
    const was = JSON.parse(FILE);
    was.nodes[2].x = 5;
    expect(out).toEqual(was);
  });

  it('reads an empty file, and one with no lists, as an empty canvas', () => {
    for (const s of ['', ' \n', '\uFEFF', '{}']) expect(cards(parse(s))).toEqual([]);
    expect(serialize(parse('{}'))).toBe('{\n\t"nodes":[],\n\t"edges":[]\n}');
  });

  it('refuses a broken file', () => {
    for (const s of ['{"nodes":[', '[]', 'null', '"x"', '{"nodes":{}}', '{"edges":"no"}', '# A note']) expect(() => parse(s)).toThrow(Unreadable);
  });

  it('draws only what it can place', () => {
    expect(cards(parse(FILE)).map((c) => c.id)).toEqual(['g', 'a', 'b', 'z']);
    expect(lines(parse(FILE)).map((l) => l.id)).toEqual(['e', 'f']);
  });
});

describe('app cards', () => {
  it('knows its own block, and one copied from a note', () => {
    expect(appIn(appBlock('packing-list'))).toBe('packing-list');
    expect(appIn('```helenite-app media page=tv\n```')).toBe('media');
    expect(appIn('~~~helenite-app\nmedia\nheight: 300\n~~~\n')).toBe('media');
  });
  it('is a text card when there is more than the block', () => {
    expect(appIn('Look:\n```helenite-app\nmedia\n```')).toBeNull();
    expect(appIn('```js\nmedia\n```')).toBeNull();
  });
  it('moves an app named on the fence inside the block', () => {
    expect(drawable('```helenite-app media page=tv\n```')).toBe('```helenite-app\nmedia\npage: tv\n```');
    expect(drawable(appBlock('media'))).toBe(appBlock('media'));
    expect(drawable('text')).toBe('text');
  });
});

describe('tasks', () => {
  const T = '---\nx: 1\n---\n- [ ] one\n```\n- [ ] code\n```\n  1. [x] two\n- [link](x)';
  it('ticks the nth one drawn', () => {
    expect(setTask(T, 0, true)).toContain('- [x] one');
    expect(setTask(T, 1, false)).toContain('1. [ ] two');
    expect(setTask(T, 1, false)).toContain('- [ ] code');
    expect(setTask(T, 2, true)).toBeNull();
  });
});

describe('changes', () => {
  it('takes a card away with its lines', () => {
    const doc = remove(parse(FILE), 'b');
    expect(cards(doc).map((c) => c.id)).toEqual(['g', 'a', 'z']);
    expect(lines(doc)).toEqual([]);
    expect(doc.nodes).toHaveLength(5);
  });
  it('joins two cards once', () => {
    const one = addLine(parse(FILE), { id: 'a', side: 'right' }, { id: 'z', side: 'left' });
    const two = addLine(one.doc, { id: 'a', side: 'right' }, { id: 'z', side: 'left' });
    expect(two.id).toBe(one.id);
    expect(lines(two.doc)).toHaveLength(3);
  });
  it('moves what lies in a group with it', () => {
    expect(movesWith(parse(FILE), 'g')).toEqual(['g', 'a', 'b']);
    expect(movesWith(parse(FILE), 'a')).toEqual(['a']);
  });
  it('adds a card with an id of its own', () => {
    const { doc, id } = addCard(parse(''), { type: 'text', text: 'x', x: 1, y: 2, width: 3, height: 4 });
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(cards(doc)).toEqual([{ id, type: 'text', text: 'x', x: 1, y: 2, width: 3, height: 4 }]);
  });
  it('follows a renamed note and a moved folder, and nothing else', () => {
    const doc = parse(FILE);
    expect(cards(renameFile(doc, 'Trips/Japan.md', 'Trips/Japan 2.md'))[1]!.file).toBe('Trips/Japan 2.md');
    expect(cards(renameFile(doc, 'Trips', 'Old/Trips'))[1]!.file).toBe('Old/Trips/Japan.md');
    expect(renameFile(doc, 'Trip', 'X')).toBe(doc);
  });
});
