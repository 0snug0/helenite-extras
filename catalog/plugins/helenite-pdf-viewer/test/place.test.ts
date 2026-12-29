import { expect, test } from 'vitest';
import { Layout } from '../src/layout';
import { START, facts, fitZoom, looksWhole, pageOfLink, placeOf, stateOf, stepZoom } from '../src/place';

test('a view state brings back the page and the zoom, and what it does not name stays', () => {
  const place = { page: 7, top: 0.25, zoom: 1.5 };
  expect(placeOf(stateOf(place), START)).toEqual(place);
  expect(placeOf({ file: 'a.pdf' }, place)).toEqual(place);
  expect(placeOf({ page: 3 }, place)).toEqual({ page: 3, top: 0, zoom: 1.5 });
  expect(placeOf({ page: 'x', top: 9, zoom: null }, place)).toEqual({ page: 7, top: 0.25, zoom: null });
  expect(placeOf({ page: 2, top: 9, zoom: 99 }, place)).toEqual({ page: 2, top: 1, zoom: 4 });
});

test('the page of a link', () => {
  expect(pageOfLink('#page=4')).toBe(4);
  expect(pageOfLink('#page=12&selection=1,2')).toBe(12);
  for (const none of ['#page=0', '#Heading', '', undefined]) expect(pageOfLink(none)).toBeNull();
});

test('zoom goes by steps from any size, and stops at the ends', () => {
  expect(stepZoom(1, 1)).toBe(1.1);
  expect(stepZoom(0.41, -1)).toBe(0.33);
  expect(stepZoom(4, 1)).toBe(4);
  expect(stepZoom(0.1, -1)).toBe(0.25);
  expect(fitZoom(600, 400)).toBe(0.5);
  expect(fitZoom(600, 4000)).toBe(1);
});

test('the line at the bottom, and a file that is still being written', () => {
  expect(facts({ page: 1, pages: 12, zoom: 1, bytes: 1_400_000 })).toEqual(['Page 1 of 12', '100%', '1.4 MB']);
  expect(facts({ bytes: 0 })).toEqual(['0 B']);
  const bytes = (s: string) => new TextEncoder().encode(s);
  expect(looksWhole(bytes('%PDF-1.7 … %%EOF\n'))).toBe(true);
  expect(looksWhole(bytes('%PDF-1.7 … 12 0 obj'))).toBe(false);
});

const paper = { width: 600, height: 900 };
const turned = { width: 900, height: 600 };

test('pages lie under each other in the middle, each fitted to the width', () => {
  const l = new Layout([paper, turned, paper], null, 432, 16, 12);
  expect(l.boxes.map((b) => [b.left, b.top, b.width, b.height])).toEqual([[16, 16, 400, 600], [16, 628, 400, 266], [16, 906, 400, 600]]);
  expect(l.height).toBe(906 + 600 + 16);
  for (const place of [{ page: 1, top: 0 }, { page: 2, top: 0.5 }, { page: 3, top: 0.25 }]) expect(l.placeAt(l.yOf(place)).page).toBe(place.page);
  expect(l.placeAt(l.yOf({ page: 3, top: 0.25 })).top).toBeCloseTo(0.25);
  expect(l.yOf({ page: 99, top: 0 })).toBe(l.yOf({ page: 3, top: 0 }));
});

test('the page you are on is the first one wholly in view, or the one that fills most of it', () => {
  const l = new Layout([turned, paper, paper], null, 432, 16, 12);
  expect(l.mainPage(0, 800)).toBe(1);
  expect(l.mainPage(200, 800)).toBe(2);
  expect(l.mainPage(700, 300)).toBe(2);
});

test('a page wider than the tab keeps its edge within reach when another page is wider still', () => {
  const l = new Layout([paper, turned], 1, 500, 16, 12);
  const left = l.boxes[0]!.left;
  expect(l.xOf({ page: 1, top: 0 }, 0, 500, 16)).toBe(left - 16);
  expect(l.xOf({ page: 1, top: 0 }, left + 50, 500, 16)).toBe(left + 50);
  const wide = new Layout([paper, turned], 1, 1000, 16, 12);
  expect(wide.xOf({ page: 1, top: 0 }, 0, 1000, 16)).toBe((wide.width - 1000) / 2);
});
