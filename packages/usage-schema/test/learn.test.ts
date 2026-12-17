import { describe, expect, it } from 'vitest';
import { LEARN, looksNoisy, looksSecret, parseConfig, parseEvent, parseProfile, parseSample, parseSamples, serializeEvent, serializeProfile, type Profile } from '../src';

describe('looksSecret', () => {
  it.each(['a.b@example.com', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abc123', '4111 1111 1111 1111', 'deadbeefdeadbeef0123', 'sk-abcdefghijkl123', 'token: abc', 'aGVsbG93b3JsZDEyMzQ1Njc4OTBhYmM=', '123e4567-e89b-12d3-a456-426614174000'])('flags %s', (v) => expect(looksSecret(v)).toBe(true));
  it.each(['Why does my sourdough collapse?', 'Politics', 'Like', 'By Jane Doe', 'Top stories of 2026'])('keeps %s', (v) => expect(looksSecret(v)).toBe(false));
});
describe('looksNoisy', () => {
  it.each(['8841920', 'x7Qp91Zk20Ab', '12:44 · 2026-12-01 #3'])('flags %s', (v) => expect(looksNoisy(v)).toBe(true));
  it.each(['Senate passes budget bill', 'Politics'])('keeps %s', (v) => expect(looksNoisy(v)).toBe(false));
});
describe('samples, profiles, items', () => {
  it('drops a whole sample when a value looks like a secret', () => {
    expect(parseSample({ k: 'page', p: '/a', f: { title: 'Hi', h1: 'me@x.com' } })).toBeNull();
    expect(parseSample({ k: 'page', p: '/a', f: { title: 'Hi' } })).toEqual({ k: 'page', p: '/a', f: { title: 'Hi' } });
    expect(parseSample({ k: 'click', p: '/a', label: 'Like', tag: 'button' })).toEqual({ k: 'click', p: '/a', label: 'Like', tag: 'button' });
  });
  it('skips bad samples in a file', () => {
    const f = parseSamples(JSON.stringify({ domain: 'a.com', samples: [{ k: 'x' }, { k: 'page', p: '/', f: { title: 'T' } }] }));
    expect(f?.samples).toHaveLength(1);
    expect(parseSamples('nope')).toBeNull();
  });
  it('round-trips a profile', () => {
    const p: Profile = { v: 1, domain: 'a.com', status: 'review', samples: 100, created: 1, fields: [{ key: 'title', name: 'Page title', source: 'Page title', kind: 'field', coverage: 1, enabled: true }], dropped: [{ key: 'ad', name: 'Ad', reason: 'changes on every load' }] };
    expect(parseProfile(serializeProfile(p))).toEqual({ ...p, fields: [{ ...p.fields[0], times: undefined }] });
  });
  it('reads an item event and drops secret values', () => {
    const ev = { t: 'item', ts: 1, day: '2026-12-01', domain: 'a.com', path: '/p/:id', fields: { title: 'Hello', h1: 'a@b.co' } } as const;
    expect(parseEvent(serializeEvent(ev as any))).toEqual({ ...ev, fields: { title: 'Hello' } });
    expect(parseEvent(JSON.stringify({ ...ev, fields: { h1: 'a@b.co' } }))).toBeNull();
  });
  it('reads learn sites from the config', () => {
    expect(parseConfig(JSON.stringify({ learnSites: ['www.A.com', 'bad'], learnStop: ['a.com'] }))).toMatchObject({ learnSites: ['a.com'], learnStop: ['a.com'] });
    expect(LEARN.samples).toBe(100);
  });
});
