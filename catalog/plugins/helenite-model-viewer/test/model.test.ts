import { describe, expect, it } from 'vitest';
import { facts, formatDimensions, isModel, step, unitOf, viewable, wholeStl } from '../src/model';
import { binaryStl, buffer, textStl } from './samples';

const bytes = (s: string) => buffer(new TextEncoder().encode(s));

describe('models', () => {
  it('knows the two kinds, whatever the case', () => {
    expect([isModel('STL'), isModel('3mf'), isModel('obj')]).toEqual([true, true, false]);
  });

  it('lists a folder\'s models in name order, numbers by value, and goes round', () => {
    const entries = [{ name: 'b10.stl', extension: 'stl' }, { name: 'note.md', extension: 'md' }, { name: 'sub' }, { name: 'b2.3mf', extension: '3mf' }];
    expect(viewable(entries).map((f) => f.name)).toEqual(['b2.3mf', 'b10.stl']);
    expect(step(0, -1, 3)).toBe(2);
  });

  it('knows a whole STL file from a half-written one', () => {
    expect(wholeStl(binaryStl())).toBe(true);
    expect(wholeStl(binaryStl().slice(0, 300))).toBe(false);
    expect(wholeStl(bytes(textStl()))).toBe(true);
    expect(wholeStl(bytes(textStl().slice(0, 400)))).toBe(false);
    expect(wholeStl(new ArrayBuffer(0))).toBe(false);
    expect(wholeStl(bytes('not a model at all'))).toBe(false);
  });

  it('reads a 3MF file\'s unit', () => {
    expect(unitOf('<?xml?><model unit="inch" xmlns="x">')).toBe('in');
    expect(unitOf('<model xml:lang="en-US" unit="micron">')).toBe('µm');
    expect(unitOf('<model xmlns="x">')).toBe('mm');
  });

  it('writes the facts line', () => {
    expect(facts({ extension: 'stl', shape: { size: [92, 92.04, 78.25], unit: 'mm', triangles: 3168 }, bytes: 183296, index: 1, count: 5 }).map((f) => f.text))
      .toEqual(['STL', '92 × 92 × 78.3 mm', '3,168 triangles', '179 KB', '2 of 5']);
    expect(formatDimensions([2, 3.256, 4], 'in')).toBe('2 × 3.26 × 4 in');
    expect(facts({ extension: '3mf', bytes: 0, index: 0, count: 1 }).map((f) => f.text)).toEqual(['3MF', '0 B']);
  });
});
