import { describe, expect, it } from 'vitest';
import { cleanPath, dayOfFile, normalizeDomain, parseConfig, parseEvent, parseEvents, recordingLevel, serializeEvent, type PostEvent } from '../src';

const post: PostEvent = { t: 'post', ts: 1, day: '2026-12-01', domain: 'reddit.com', path: '/r/a/comments/x/t', action: 'upvote', id: 't3_x', title: 'Hello', sub: 'a' };

describe('events', () => {
  it('round-trips a post and a time event', () => {
    expect(parseEvent(serializeEvent(post))).toEqual(post);
    const t = { t: 'time' as const, ts: 2, day: '2026-12-01', domain: 'github.com', secs: 30 };
    expect(parseEvent(serializeEvent(t))).toEqual(t);
  });
  it('drops malformed lines and keeps the rest', () => {
    const text = ['not json', '', '{"t":"time","ts":1,"day":"bad","domain":"a.com","secs":1}', serializeEvent(post), '{"t":"post","ts":1,"day":"2026-12-01","domain":"a.com","action":"zap","id":"1","title":"x"}'].join('\n');
    expect(parseEvents(text)).toEqual([post]);
  });
  it('strips query and hash from a path and caps text', () => {
    expect(cleanPath('/r/a/comments/x?utm=1#c')).toBe('/r/a/comments/x');
    const ev = parseEvent(JSON.stringify({ ...post, path: '/p?token=1', title: 'x'.repeat(900) })) as PostEvent;
    expect(ev.path).toBe('/p');
    expect(ev.title).toHaveLength(300);
  });
  it('ignores fields it does not know, such as a body', () => {
    const ev = parseEvent(JSON.stringify({ ...post, body: 'secret text' })) as any;
    expect(ev.body).toBeUndefined();
  });
  it('names files by day', () => {
    expect(dayOfFile('events-2026-12-01.jsonl')).toBe('2026-12-01');
    expect(dayOfFile('_config.json')).toBeNull();
  });
});

describe('config and recording level', () => {
  it('defaults to reddit as a detail site', () => {
    expect(parseConfig(null)).toMatchObject({ paused: false, detailSites: ['reddit.com'], neverSites: [] });
    expect(parseConfig('{broken')).toMatchObject({ detailSites: ['reddit.com'] });
  });
  it('normalizes domains', () => {
    expect(normalizeDomain('https://www.Reddit.com/r/a')).toBe('reddit.com');
    expect(normalizeDomain('localhost')).toBe('');
  });
  it('decides what a site may record', () => {
    const c = parseConfig(JSON.stringify({ detailSites: ['reddit.com'], neverSites: ['bank.example.com'] }));
    expect(recordingLevel(c, 'old.reddit.com')).toBe('detail');
    expect(recordingLevel(c, 'github.com')).toBe('time');
    expect(recordingLevel(c, 'bank.example.com')).toBe('none');
    expect(recordingLevel({ ...c, paused: true }, 'reddit.com')).toBe('none');
  });
});
