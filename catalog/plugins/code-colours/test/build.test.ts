import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const main = readFileSync(join(__dirname, '../dist/main.js'), 'utf8');

function load() {
  const module = { exports: {} as { default?: unknown } };
  class Plugin {}
  new Function('module', 'exports', 'require', main)(module, module.exports, () => ({ Plugin }));
  return module.exports.default;
}

test('the built plugin loads and leaves no global Prism behind', () => {
  expect(load()).toBeTypeOf('function');
  expect('Prism' in globalThis).toBe(false);
  expect('Prism' in window).toBe(false);
});

test('a Prism that was there before is put back untouched', () => {
  const other = { highlight: () => '' };
  (globalThis as any).Prism = other;
  load();
  expect((globalThis as any).Prism).toBe(other);
  expect(Object.keys(other)).toEqual(['highlight']);
  delete (globalThis as any).Prism;
});

test('the built plugin is small, with no source map, and keeps the licence', () => {
  expect(Buffer.byteLength(main)).toBeLessThan(100 * 1024);
  expect(main).not.toContain('sourceMappingURL');
  expect(main).toContain('Lea Verou');
});
