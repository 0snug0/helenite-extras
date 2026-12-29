import type { PDFDocumentProxy } from 'pdfjs-dist';
import { gzipSync } from 'node:zlib';
import { expect, test, vi } from 'vitest';
import { linkOf, resolveLink } from '../src/links';
import { countText, findAll, fold } from '../src/match';
import { lazyPack } from '../src/pack';
import { watchSelection } from '../src/select';
import { Texts } from '../src/texts';

const found = (text: string, query: string) => findAll(fold(text), query).map((m) => text.slice(m.from, m.to));

test('finds words whatever their case, accents, gaps and line breaks', () => {
  expect(found('Café Crème at the mill', 'creme  AT')).toEqual(['Crème at']);
  expect(found('one\ntwo one two', 'one two')).toEqual(['one\ntwo', 'one two']);
  expect(found('a hyphen-\nated word', 'hyphenated')).toEqual(['hyphen-\nated']);
  expect(found('a hyphen-\nated word', 'word')).toEqual(['word']);
  expect(found('the ﬁrst 𝐁old', 'first b')).toEqual(['ﬁrst 𝐁']);
  expect(found('anything', '  ')).toEqual([]);
});

test('what the find bar says', () => {
  const o = { query: 'x', total: 0, at: 0, busy: false, noText: false };
  expect(countText({ ...o, total: 7, at: 1 })).toBe('2 of 7');
  expect(countText({ ...o, total: 7, at: 1, busy: true })).toBe('2 of 7+');
  expect(countText({ ...o, busy: true, noText: true })).toBe('Searching');
  expect(countText(o)).toBe('No matches');
  expect(countText({ ...o, noText: true })).toBe('No text in this PDF');
  expect(countText({ ...o, query: '' })).toBe('');
});

test('only links to the web and to pages are links', () => {
  expect(linkOf({ subtype: 'Link', url: 'https://example.com/' }, 0)).toEqual({ url: 'https://example.com/' });
  expect(linkOf({ subtype: 'Link', url: 'file:///etc/hosts' }, 0)).toBeNull();
  expect(linkOf({ subtype: 'Link', url: 'javascript:alert(1)' }, 0)).toBeNull();
  expect(linkOf({ subtype: 'Link', action: 'Print' }, 0)).toBeNull();
  expect(linkOf({ subtype: 'Widget', url: 'https://example.com/' }, 0)).toBeNull();
  expect(linkOf({ subtype: 'Link', action: 'NextPage' }, 3)).toEqual({ page: 5 });
});

const page = (words: string[]) => ({
  getTextContent: async () => ({ items: words.map((str) => ({ str, hasEOL: true })) }),
  getViewport: () => ({ height: 800, convertToViewportPoint: (x: number, y: number) => [x, 800 - y] }),
});
const doc = {
  numPages: 3,
  getPage: async (n: number) => (n === 2 ? Promise.reject(new Error('damaged page')) : page([`page ${n}`, 'end'])),
  getDestination: async (name: string) => (name === 'heating' ? [{ num: 9 }, { name: 'XYZ' }, 0, 600, null] : null),
  getPageIndex: async () => 2,
} as unknown as PDFDocumentProxy;

test('a link inside the PDF leads to a page and a height on it', async () => {
  expect(await resolveLink(doc, { dest: 'heating' })).toEqual({ page: 3, top: 0.25 });
  expect(await resolveLink(doc, { dest: [0, { name: 'Fit' }] })).toEqual({ page: 1, top: 0 });
  expect(await resolveLink(doc, { dest: 'nowhere' })).toBeNull();
  expect(await resolveLink(doc, { dest: [40, { name: 'Fit' }] })).toBeNull();
  expect(await resolveLink(doc, { page: 9 })).toEqual({ page: 3, top: 0 });
});

test('a page that cannot be read has no words, and the others keep theirs', async () => {
  const texts = new Texts(doc);
  expect(await texts.page(0)).toMatchObject({ raw: 'page 1\nend\n', starts: [0, 7] });
  expect(await texts.all()).toBe('page 1\nend\n\n\n\npage 3\nend');
});

test('copies the selection, and every page after Cmd+A', async () => {
  const writeText = vi.fn(async () => {});
  const selection = { isCollapsed: false, rangeCount: 0, toString: () => 'some\0 words', selectAllChildren: () => {} };
  const owner = Object.assign(new EventTarget(), { getSelection: () => selection, defaultView: Object.assign(new EventTarget(), { navigator: { clipboard: { writeText } } }) });
  const root = Object.assign(new EventTarget(), { ownerDocument: owner, querySelectorAll: () => [] });
  watchSelection(root as unknown as HTMLElement, new Texts(doc), new AbortController().signal);
  const setData = vi.fn();
  const copy = () => root.dispatchEvent(Object.assign(new Event('copy', { cancelable: true }), { clipboardData: { setData } }));
  copy();
  expect(setData).toHaveBeenCalledWith('text/plain', 'some words');
  root.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'a', metaKey: true }));
  copy();
  await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('page 1\nend\n\n\n\npage 3\nend'));
  expect(setData).toHaveBeenCalledTimes(1);
});

test('unpacks the files the build put in, once until they are let go', async () => {
  const list = Buffer.from(JSON.stringify([['a', 2], ['b', 3]]));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(list.length);
  const pack = lazyPack(gzipSync(Buffer.concat([size, list, Buffer.from('hithe')])).toString('base64'));
  const files = await pack.get();
  expect([...files].map(([name, data]) => [name, new TextDecoder().decode(data)])).toEqual([['a', 'hi'], ['b', 'the']]);
  expect(await pack.get()).toBe(files);
  pack.forget();
  expect(await pack.get()).not.toBe(files);
});
