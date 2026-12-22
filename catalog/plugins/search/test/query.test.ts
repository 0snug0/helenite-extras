import { describe, expect, it } from 'vitest';
import { MAX_SHOWN, matcher, parseQuery } from '../src/query';

const find = (q: string, text: string, matchCase = false) => matcher(parseQuery(q, matchCase))(text);
const shown = (q: string, text: string, matchCase = false) => find(q, text, matchCase).map((h) => h.parts.map((p) => (p.hit ? `[${p.text}]` : p.text)).join(''));

describe('parseQuery', () => {
  it('splits words and keeps quoted phrases', () => {
    expect(parseQuery('map  "no signal" tiles').terms).toEqual(['map', 'no signal', 'tiles']);
  });
  it('reads a quote still being typed to the end, and ignores empty ones', () => {
    expect(parseQuery('a "no sig').terms).toEqual(['a', 'no sig']);
    expect(parseQuery('"" " " "').terms).toEqual([]);
  });
  it('drops repeats, by case only when case matters', () => {
    expect(parseQuery('Map map').terms).toHaveLength(1);
    expect(parseQuery('Map map', true).terms).toHaveLength(2);
  });
});

describe('matcher', () => {
  it('needs every word, in any order and on any line', () => {
    expect(shown('tiles offline', 'works offline\nnothing\nsave the tiles')).toEqual(['works [offline]', 'save the [tiles]']);
    expect(find('tiles offline', 'works offline')).toEqual([]);
  });
  it('gives the line number', () => {
    expect(find('b', 'a\r\n\r\nb').map((h) => h.line)).toEqual([2]);
  });
  it('matches a phrase only as a phrase, whatever the spaces', () => {
    expect(shown('"no signal"', 'no  signal here\nsignal no')).toEqual(['[no  signal] here']);
    expect(find('"no signal"', 'no\nsignal')).toEqual([]);
  });
  it('ignores case until asked', () => {
    expect(shown('OFFLINE', 'Offline')).toEqual(['[Offline]']);
    expect(find('OFFLINE', 'Offline', true)).toEqual([]);
  });
  it('takes special characters literally', () => {
    expect(shown('a.b (x) [y] c/d {1} - \\n', 'a.b (x) [y] c/d {1} - \\n axb')).toEqual(['[a.b] [(x)] [[y]] [c/d] [{1}] [-] [\\n] axb']);
  });
  it('marks the longest of two overlapping words', () => {
    expect(shown('off offline', 'offline off')).toEqual(['[offline] [off]']);
  });
  it('marks the right place after a letter whose lower case is longer', () => {
    expect(shown('map', 'İİİ map')).toEqual(['İİİ [map]']);
  });
  it('cuts a very long line around its first match', () => {
    const [line] = shown('needle', `${'word '.repeat(500)}needle${' word'.repeat(500)}`);
    expect(line).toMatch(/^…word .*\[needle\] .*…$/);
    expect(line.length).toBeLessThan(MAX_SHOWN + 10);
  });
  it('finds nothing for an empty box', () => {
    expect(find('  ', 'text')).toEqual([]);
  });
});
