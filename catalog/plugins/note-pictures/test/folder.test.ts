import { describe, expect, it } from 'vitest';
import { cleanFolder, currentValue, freePath, whereOf } from '../src/folder';
import { block, insertInto } from '../src/insert';

const vault = (value: unknown, own = false) => ({ getConfig: () => value, isConfigExplicit: () => own });

describe('the folder', () => {
  it('is Attachments while nothing sets one, else what is set', () => {
    expect(currentValue(vault('/'))).toBe('Attachments');
    expect(currentValue(vault('/', true))).toBe('/');
    expect(currentValue(vault('./assets'))).toBe('./assets');
  });

  it('knows the three places', () => {
    expect(['/', './', './assets', 'Files/Pics'].map(whereOf)).toEqual(['root', 'beside', 'beside', 'folder']);
  });

  it('takes only a folder of the vault', () => {
    expect(cleanFolder(' /Files//Pics/ ')).toBe('Files/Pics');
    expect(cleanFolder('../out')).toBeNull();
    expect(cleanFolder('  ')).toBeNull();
  });

  it('numbers a name that is taken', async () => {
    const there = new Set(['A/x.png', 'A/x 1.png']);
    expect(await freePath('A', 'x.png', async (p) => there.has(p))).toBe('A/x 2.png');
  });
});

describe('the inserted text', () => {
  it('puts each link on its own line and leaves the cursor below', () => {
    expect(block(['![[a]]', '![[b]]'], '')).toBe('![[a]]\n![[b]]\n');
    expect(block(['![[a]]'], 'Some words')).toBe('\n![[a]]\n');
  });

  it('writes a note that was left behind at the same place, or at its end if it changed', () => {
    expect(insertInto('one\n\ntwo', 'one\n\ntwo', 4, 4, ['![[a]]'])).toBe('one\n![[a]]\n\ntwo');
    expect(insertInto('one, edited', 'one', 0, 0, ['![[a]]'])).toBe('one, edited\n![[a]]\n');
  });
});
