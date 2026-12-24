import { describe, expect, it } from 'vitest';
import { linesFor, menuLines, projectPath, splitExtension } from '../src/lines';

describe('lines', () => {
  it('a note', () => expect(linesFor({ folder: false, extension: 'md' })).toEqual(['duplicate', 'link', 'path', 'full-path', 'finder']));
  it('another file, or one with no extension', () => {
    for (const extension of ['pdf', '']) expect(linesFor({ folder: false, extension })).toEqual(['duplicate', 'path', 'full-path', 'open', 'finder']);
  });
  it('a folder and the project’s own folder get no Duplicate', () => expect(linesFor({ folder: true, extension: '' })).toEqual(['path', 'full-path', 'finder']));
  it('adds no line the app already has, and says which path it copies', () => {
    const shown = ['Open in new tab', 'Copy path', 'Show in Finder', 'Delete'];
    expect(menuLines({ folder: false, extension: 'md' }, shown).map((l) => l.title)).toEqual(['Duplicate', 'Copy link', 'Copy path from project']);
    expect(menuLines({ folder: true, extension: '' }, shown).map((l) => l.title)).toEqual(['Copy path from project']);
    expect(menuLines({ folder: true, extension: '' }, []).map((l) => l.title)).toEqual(['Copy path', 'Copy full path', 'Show in Finder']);
  });
  it('writes the project’s own folder as "."', () => {
    expect(projectPath('/')).toBe('.');
    expect(projectPath('Projects/Plan é.md')).toBe('Projects/Plan é.md');
  });
  it('splits off only the extension', () => {
    expect(splitExtension('a.b/Plan v1.2.md', 'md')).toEqual(['a.b/Plan v1.2', 'md']);
    expect(splitExtension('a.b/Makefile', '')).toEqual(['a.b/Makefile', '']);
  });
});
