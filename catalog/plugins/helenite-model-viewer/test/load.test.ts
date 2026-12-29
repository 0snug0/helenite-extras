// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readModel } from '../src/load';
import { binaryStl, buffer, textStl, threeMf } from './samples';

const bytes = (s: string) => buffer(new TextEncoder().encode(s));

describe('reading', () => {
  it.each([['text', () => bytes(textStl())], ['binary', () => binaryStl()]])('reads a %s STL in millimetres', (_, data) => {
    const model = readModel(data(), 'stl');
    expect([model.size, model.unit, model.triangles, model.plain.length]).toEqual([[10, 20, 30], 'mm', 12, 1]);
  });

  it('reads a 3MF in the unit it names, with no colour of its own', () => {
    const model = readModel(threeMf('inch'), '3mf');
    expect([model.size, model.unit, model.triangles, model.plain.length]).toEqual([[2, 3, 4], 'in', 12, 1]);
  });

  it('refuses a damaged, empty or half-written file', () => {
    for (const extension of ['stl', '3mf']) {
      expect(() => readModel(new ArrayBuffer(0), extension)).toThrow();
      expect(() => readModel(bytes('damaged'), extension)).toThrow();
    }
    expect(() => readModel(threeMf('millimeter').slice(0, 200), '3mf')).toThrow();
    expect(() => readModel(binaryStl().slice(0, 300), 'stl')).toThrow();
  });
});
