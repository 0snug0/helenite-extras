import { describe, expect, it } from 'vitest';
import { noteLinkAt } from '../src/note-link';

/** The link at `‸`, which marks the character pointed at. */
const at = (marked: string) => noteLinkAt(marked.replace('‸', ''), marked.indexOf('‸'))?.link ?? null;

describe('the note link at a place', () => {
  it.each([
    ['see [[Tr‸ip]] now', 'Trip'],
    ['[[Trip|what we ‸did]]', 'Trip'],
    ['[[‸Trip|what we did]]', 'Trip'],
    ['[[Trip#Pack‸ing list]]', 'Trip#Packing list'],
    ['[[#Open ‸questions]]', '#Open questions'],
    ['| [[Trip\\|sho‸wn]] |', 'Trip'],
    ['[[#Use `npm` ‸here]]', '#Use `npm` here'],
    ['[the ‸plan](Trip%20planner.md)', 'Trip planner.md'],
    ['[the plan](Projects/Trip%20‸planner.md#Time%20line)', 'Projects/Trip planner.md#Time line'],
    ['[plan](<Trip pl‸anner.md> "Title")', 'Trip planner.md'],
    ['[p](Trip%20(o‸ld).md)', 'Trip (old).md'],
    ['a `b` [[c‸]]', 'c'],
  ])('finds %j', (line, link) => expect(at(line)).toBe(link));

  it('tells two links on one line apart, and finds neither between them', () => {
    const line = '[[One]] and [two](Two.md)';
    expect(noteLinkAt(line, 2)).toEqual({ link: 'One', from: 0, to: 7 });
    expect(noteLinkAt(line, 13)).toEqual({ link: 'Two.md', from: 12, to: 25 });
    expect(noteLinkAt(line, 9)).toBeNull();
    expect(noteLinkAt(line, 7)).toBeNull();
  });

  it.each([
    '![[Pho‸to]]', '![a ‸picture](photo.png)', '[we‸b](https://example.com)', '[ma‸il](mailto:a@b.co)', '[x‸](//example.com)',
    '`[[co‸de]]`', '``a ` [[co‸de]]``', '`[a](b‸.md)`', '\\[[no‸t]]', '[[ ‸ ]]', '[empty‸]()', 'no li‸nk',
  ])('finds none in %j', (line) => expect(at(line)).toBeNull());
});
