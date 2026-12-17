import { describe, expect, it } from 'vitest';
import type { PostEvent, TimeEvent, UsageEvent } from '@helenite/usage-schema';
import { DEFAULT_FILTERS, daysBefore, filterPosts, formatDuration, insights, summarizeSites } from '../src/aggregate';

const TODAY = '2026-12-16';
const time = (domain: string, day: string, secs = 60): TimeEvent => ({ t: 'time', ts: Date.parse(day), day, domain, secs });
let n = 0;
const post = (action: PostEvent['action'], id: string, o: Partial<PostEvent> = {}): PostEvent => ({
  t: 'post', ts: ++n, day: TODAY, domain: 'reddit.com', path: '/r/a/comments/x', action, id, title: `Post ${id}`, sub: 'a', ...o,
});

describe('sites', () => {
  it('marks a site Daily when it was used on 5 of the last 7 days', () => {
    const five = [0, 1, 2, 3, 4].map((i) => time('reddit.com', daysBefore(TODAY, i)));
    const four = [0, 1, 2, 3].map((i) => time('github.com', daysBefore(TODAY, i)));
    const r = summarizeSites([...four, ...five], '30d', TODAY);
    expect(r.map((s) => [s.domain, s.daily])).toEqual([['reddit.com', true], ['github.com', false]]);
  });
  it('counts days outside the 7-day window toward the range but not toward Daily', () => {
    const old = [10, 11, 12, 13, 14].map((i) => time('a.com', daysBefore(TODAY, i)));
    const [s] = summarizeSites(old, '30d', TODAY);
    expect(s).toMatchObject({ daysUsed: 5, daily: false, activeSecs: 300 });
    expect(summarizeSites(old, '7d', TODAY)).toEqual([]);
  });
  it('sorts Daily first, then by time', () => {
    const e: UsageEvent[] = [time('slow.com', TODAY, 10), time('busy.com', TODAY, 900)];
    expect(summarizeSites(e, 'today', TODAY).map((s) => s.domain)).toEqual(['busy.com', 'slow.com']);
  });
});

describe('posts and insights', () => {
  const events: UsageEvent[] = [
    post('open', 'p1'), post('upvote', 'p1'), post('open', 'p2', { sub: 'b' }), post('downvote', 'p2', { sub: 'b' }),
    post('open', 'p3'), post('upvote', 'p3'), post('unvote', 'p3'), post('open', 'p1'),
  ];
  it('counts distinct posts and uses the last vote', () => {
    const i = insights(events, 'reddit.com', DEFAULT_FILTERS, TODAY);
    expect(i).toMatchObject({ opened: 3, liked: 1, disliked: 1 });
    expect(i.topSubs).toEqual([['a', 2], ['b', 1]]);
    expect(i.likedPerMonth.at(-1)).toEqual(['2026-12', 1]);
  });
  it('filters by subreddit, action and range', () => {
    expect(filterPosts(events, 'reddit.com', { ...DEFAULT_FILTERS, sub: 'b' }, TODAY)).toHaveLength(2);
    expect(filterPosts(events, 'reddit.com', { ...DEFAULT_FILTERS, action: 'liked' }, TODAY).map((e) => e.id)).toEqual(['p1']);
    expect(filterPosts(events, 'reddit.com', { ...DEFAULT_FILTERS, range: 'today' }, '2026-12-20')).toHaveLength(0);
  });
  it('lists newest first', () => {
    expect(filterPosts(events, null, DEFAULT_FILTERS, TODAY)[0].ts).toBe(Math.max(...events.map((e) => e.ts)));
  });
});

it('formats durations', () => {
  expect(formatDuration(45)).toBe('45s');
  expect(formatDuration(3720)).toBe('1h 2m');
  expect(formatDuration(7200)).toBe('2h');
});
