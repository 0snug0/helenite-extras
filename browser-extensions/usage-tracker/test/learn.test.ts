import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, LEARN } from '@helenite/usage-schema';
import { clickSample, itemFields, pageSample, urlPattern } from '../src/sampler';
import { addSample, isFull, progressOf } from '../src/learn-state';

const PAGE = `<html><head><title>Senate passes budget bill</title>
<meta property="og:type" content="article"><meta name="author" content="Jane Doe">
<script type="application/ld+json">{"@type":"NewsArticle","headline":"Senate passes budget bill"}</script></head>
<body><h1>Senate passes budget bill</h1><h2>What happens next</h2><a rel="author" href="/by/jane">Jane Doe</a>
<button id="like" aria-label="Like">Like</button><a id="plain">Read more</a>
<form><input id="email" value="me@secret.com"><button id="send">Subscribe</button><textarea id="note">my private note</textarea></form>
<div contenteditable="true"><button id="inedit">Edit</button></div></body></html>`;

beforeEach(() => {
  document.documentElement.innerHTML = PAGE;
  document.title = 'Senate passes budget bill';
});

describe('urlPattern', () => {
  it('turns ids and slugs into placeholders and keeps only query keys', () => {
    expect(urlPattern('https://news.example.com/politics/2026/12/senate-passes-budget-bill?utm=abc&ref=x#c')).toBe('/politics/:id/:id/:slug?ref&utm');
    expect(urlPattern('https://a.com/')).toBe('/');
  });
});

describe('pageSample', () => {
  it('keeps structure: title, headings, byline, structured data', () => {
    const s = pageSample(document, 'https://news.example.com/politics/123');
    expect(s).toMatchObject({ k: 'page', p: '/politics/:id', f: { title: 'Senate passes budget bill', h1: 'Senate passes budget bill', h2: 'What happens next', author: 'Jane Doe', 'og:type': 'article', 'ld:type': 'NewsArticle' } });
  });
  it('never contains typed text or form values', () => {
    const json = JSON.stringify(pageSample(document, 'https://a.com/x'));
    expect(json).not.toContain('me@secret.com');
    expect(json).not.toContain('private note');
  });
  it('drops the whole sample when a value looks like a secret', () => {
    document.title = 'Reset for jane@doe.com';
    expect(pageSample(document, 'https://a.com/x')).toBeNull();
  });
});

describe('clickSample', () => {
  const at = (id: string) => clickSample(document.getElementById(id), 'https://a.com/p/1');
  it('labels a button or link', () => {
    expect(at('like')).toEqual({ k: 'click', p: '/p/:id', label: 'Like', tag: 'button' });
    expect(at('plain')).toMatchObject({ label: 'Read more', tag: 'a' });
  });
  it('ignores a click inside a form or an editable element', () => {
    expect(at('send')).toBeNull();
    expect(at('email')).toBeNull();
    expect(at('note')).toBeNull();
    expect(at('inedit')).toBeNull();
  });
});

describe('itemFields', () => {
  it('returns only the enabled keys, with section from the URL', () => {
    expect(itemFields(document, 'https://a.com/politics/2026', ['title', 'section', 'author'])).toEqual({ title: 'Senate passes budget bill', author: 'Jane Doe', section: 'politics' });
    expect(itemFields(document, 'https://a.com/politics/2026', [])).toEqual({});
  });
});

describe('learn state', () => {
  it('collects up to the target, re-checks secrets, and reports progress', () => {
    let st = { samples: [], started: 0 } as ReturnType<typeof addSample>;
    for (let i = 0; i < 120; i++) st = addSample(st, i % 2 ? { k: 'click', p: '/a', label: `L${i % 5}`, tag: 'button' } : { k: 'page', p: `/t${i % 3}`, f: { title: `T ${i}` } });
    st = addSample(st, { k: 'page', p: '/x', f: { title: 'a@b.com' } });
    expect(st.samples).toHaveLength(LEARN.samples);
    expect(isFull(st)).toBe(true);
    expect(progressOf('a.com', st, 9)).toMatchObject({ count: 100, target: 100, pageTypes: 3, clickTargets: 5 });
  });
  it('ignores a secret sample before the target', () => {
    expect(addSample({ samples: [], started: 0 }, { k: 'page', p: '/x', f: { title: 'a@b.com' } }).samples).toHaveLength(0);
    expect(DEFAULT_CONFIG.learnSites).toEqual([]);
  });
});
