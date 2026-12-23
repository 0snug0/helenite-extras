import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const main = readFileSync(join(__dirname, '../dist/main.js'), 'utf8');

test('the built plugin is small enough, with no source map, and keeps the licences', () => {
  expect(Buffer.byteLength(main)).toBeLessThan(4 * 1024 * 1024);
  expect(main).not.toContain('sourceMappingURL');
  expect(main).toContain('Knut Sveidqvist');
  expect(main).toContain('Mike Bostock');
});
