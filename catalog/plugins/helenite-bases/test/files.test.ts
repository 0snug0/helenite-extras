import { describe, expect, it } from 'vitest';
import { BaseFile, newBase, newTable } from '../src/file/base-file';
import { readFilter, type Subject } from '../src/file/filter';

const OBSIDIAN = `# My places
filters:
  and:
    - file.hasTag("place")
    - 'status != "done"'
    - or:
        - file.inFolder("Trips")
        - price.round() > 3
formulas:
  ppu: "(price / age).toFixed(2)" # per year
properties:
  status:
    displayName: Status
  formula.ppu:
    displayName: "Price per year"
summaries:
  customAverage: 'values.mean().round(3)'
someday: {a: [1, 2]}
views:
  - type: table
    name: "My table"
    limit: 10
    groupBy:
      property: note.age
      direction: DESC
    filters:
      and:
        - 'status != "done"'
    order:
      - file.name
      - note.age
      - formula.ppu
      - status
    sort:
      - property: status
        direction: DESC
    columnSize:
      note.age: 90
    summaries:
      formula.ppu: Average
  - type: map
    name: Where
    coordinates: note.at
    zoom: 4
  - type: kanban
    name: Board
    groupBy:
      property: status
      direction: ASC
    groupOrder:
      - to do
      - null
`;

describe('a .base file', () => {
  it('comes back as it was, with formulas and a map view', () => {
    expect(new BaseFile(OBSIDIAN).toString()).toBe(OBSIDIAN);
    const flat = 'views:\n- type: table\n  name: Table\n  order:\n  - file.name\n';
    expect(new BaseFile(flat).toString()).toBe(flat);
  });

  it('changes only the line that is set', () => {
    const f = new BaseFile(OBSIDIAN);
    f.setWidth(0, 'note.age', 120);
    expect(f.toString()).toBe(OBSIDIAN.replace('note.age: 90', 'note.age: 120'));
    f.setOrder(0, ['file.name', 'note.status', 'note.age']);
    expect(f.toString()).toBe(OBSIDIAN.replace('note.age: 90', 'note.age: 120').replace('      - note.age\n      - formula.ppu\n      - status\n    sort', '      - status\n      - note.age\n    sort'));
  });

  it('reads the views, and names what is not drawn', () => {
    const f = new BaseFile(OBSIDIAN);
    expect(f.views).toMatchObject([
      { at: 0, kind: 'table', name: 'My table', limit: 10, order: ['file.name', 'note.age', 'formula.ppu', 'note.status'], sort: [{ column: 'note.status', dir: 'desc' }], group: { column: 'note.age', dir: 'desc' }, widths: { 'note.age': 90 } },
      { at: 2, kind: 'board', group: { column: 'note.status', dir: 'asc' }, groupOrder: ['to do', null] },
    ]);
    expect(f.displayName('note.status')).toBe('Status');
    expect(f.notDrawn).toEqual(['formulas (ppu)', 'the map view “Where”', 'summaries', '“someday”']);
    expect(f.filter.unknown).toEqual(['price.round() > 3']);
  });

  it('takes an empty file, and says what is wrong with another', () => {
    const f = new BaseFile('');
    expect(f.views).toEqual([]);
    f.addView('board', 'note.status', ['file.name']);
    expect(new BaseFile(f.toString()).views[0]).toMatchObject({ kind: 'board', group: { column: 'note.status', dir: 'asc' } });
    expect(() => new BaseFile('a: [1')).toThrow('not valid YAML');
    expect(() => new BaseFile('- a')).toThrow('not a base');
  });

  it('makes a new one for a folder', () => {
    const f = new BaseFile(newBase('My "trips"/2026', ['status']));
    expect(f.filter.unknown).toEqual([]);
    expect(f.filter.seed.folder).toBe('My "trips"/2026');
    expect(f.views[0]!.order).toEqual(['file.name', 'note.status']);
  });
});

describe('a .table file', () => {
  it('says where the rows are, and holds no rows and no token', () => {
    const made = newTable('0123456789abcdef0123456789abcdef');
    const f = new BaseFile(made.source);
    expect(f.online).toEqual({ account: '0123456789abcdef0123456789abcdef', table: made.table, columns: made.columns });
    expect(f.views.map((v) => v.kind)).toEqual(['table', 'board']);
    expect(f.notDrawn).toEqual([]);
    expect(made.source).toMatch(/^# The rows/);
    f.setColumns(made.columns.slice(0, 1));
    f.forget(made.columns[1]!.id);
    expect(f.toString()).not.toContain(made.columns[1]!.id);
  });

  it('refuses names for SQL that this plugin did not make', () => {
    expect(new BaseFile('online:\n  table: "x; DROP TABLE y"\n').online).toBeNull();
    const f = new BaseFile('online:\n  table: b_0123456789abcdef\ncolumns:\n  - id: "1, (SELECT 1)"\n    name: x\n  - id: c_abcd1234\n    name: y\n');
    expect(f.online!.columns.map((c) => c.id)).toEqual(['c_abcd1234']);
  });
});

describe('filters', () => {
  const note: Subject = {
    tags: ['place/city', 'Fun'],
    folder: 'Trips/2026',
    has: (p) => p === 'status',
    value: (id) => ({ 'note.status': 'open', 'note.price': 12, 'note.kinds': ['a', 'b'], 'note.my date': '2026-05-01', 'file.name': 'Lisbon.md', 'file.ext': 'md' })[id],
  };
  it.each([
    ['status == "open"', true], ['status != "open"', false], ['note["my date"] > "2026-01-01"', true], ['note["my date"] < date("2026-01-01")', false],
    ['price >= 12', true], ['price > 12 || status == "open"', true], ['price > 12 && status == "open"', false], ['!(price > 12)', true],
    ['kinds.contains("a")', true], ['kinds.containsAny("x", "b")', true], ['kinds.containsAll("a", "x")', false], ['status.contains("pe")', true],
    ['file.hasTag("place")', true], ['file.hasTag("#fun")', true], ['file.hasTag("plac")', false], ['file.inFolder("Trips")', true], ['file.inFolder("Tri")', false],
    ['file.hasProperty("status")', true], ['missing.isEmpty()', true], ['!missing.isEmpty()', false], ['status', true], ['missing', false], ['missing > 3', false],
    ['file.name.startsWith("Lis")', true], ['file.ext == "md"', true],
  ])('%s is %s', (source, want) => {
    const f = readFilter(source);
    expect(f.unknown).toEqual([]);
    expect(f.test(note)).toBe(want);
  });

  it.each(['price / 2 > 3', 'file.mtime > now() - "1 week"', 'file.hasLink(this.file)', 'formula.x > 1', 'status == other', 'if(price, true)', 'status == "a" extra', 'status.lower() == "open"', 'file.nothing == 1', '=='])('names %s and leaves no row out for it', (source) => {
    const f = readFilter({ and: [source, 'status == "open"'] });
    expect(f.unknown).toEqual([source]);
    expect(f.test(note)).toBe(null);
    // What is read still counts.
    expect(readFilter({ and: [source, 'status == "x"'] }).test(note)).toBe(false);
    expect(readFilter({ or: [source, 'status == "x"'] }).test(note)).toBe(null);
    expect(readFilter({ not: [source] }).test(note)).toBe(null);
  });

  it('knows what a new note needs', () => {
    expect(readFilter({ and: ['file.hasTag("#place")', 'file.inFolder("Trips/")', 'status == "open"', 'price > 3'] }).seed).toEqual({ tags: ['place'], folder: 'Trips', values: { status: 'open' } });
  });
});
