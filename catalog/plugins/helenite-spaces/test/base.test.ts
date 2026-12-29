import { describe, expect, it } from 'vitest';
import { fakeApp } from '../../helenite-bases/test/obsidian';
import { addToBase, basePage } from '../src/base';

const READING = `filters:
  and:
    - file.hasTag("book")
views:
  - type: table
    name: All
    order: [file.name, status, author, year]
    sort:
      - property: year
        direction: DESC
`;
const note = (front: string) => `---\n${front}\n---\n`;
const project = () => fakeApp({
  'Books/Old.md': note('tags: [book]\nstatus: Read\nauthor: "[[People/Ann|Ann]]"\nyear: 1990'),
  'New.md': note('tags: [book]\nyear: 2020'),
  'Recipe.md': note('tags: [food]\nyear: 2024'),
}) as any;

describe('a base space', () => {
  it('lists the notes the base finds, in its order, with its first two columns', async () => {
    const page = await basePage(project(), READING, 'Reading', 50);
    expect(page.items).toEqual([
      { key: 'New.md', type: 'file', title: 'New' },
      { key: 'Books/Old.md', type: 'file', title: 'Old', sub: 'Read · Ann' },
    ]);
    expect(page).toMatchObject({ canAdd: true });
    expect(page.note).toBeUndefined();
  });

  it('names a filter it cannot read', async () => {
    const page = await basePage(project(), READING.replace('    - file', '    - file.mtime > now() - "30d"\n    - file'), 'Reading', 50);
    expect(page.note).toContain('file.mtime > now()');
    expect(page.items).toHaveLength(2);
  });

  it('adds a note that the space then shows', async () => {
    const app = project();
    const path = await addToBase(app, READING);
    expect((await basePage(app, READING, 'Reading', 50)).items.map((i) => i.key)).toContain(path);
  });

  it('says so when the file is not a base', async () => {
    const page = await basePage(project(), 'views: [', 'Reading', 50);
    expect(page.items).toEqual([]);
    expect(JSON.stringify(page)).toContain('Reading cannot be shown.');
  });
});
