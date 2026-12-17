// Year in review: a markdown note and a CSV of the filtered posts, written into the vault.
import type { PostEvent } from '@helenite/usage-schema';
import { postStates, type Insights } from './aggregate';

const csvCell = (v: unknown): string => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const COLUMNS = ['day', 'time', 'action', 'subreddit', 'title', 'author', 'flair', 'type', 'link_domain', 'nsfw', 'score', 'comments', 'post_id', 'path'] as const;

export function toCsv(posts: PostEvent[]): string {
  const rows = posts.map((e) =>
    [e.day, new Date(e.ts).toISOString(), e.action, e.sub, e.title, e.author, e.flair, e.ptype, e.linkDomain, e.nsfw ? 'true' : '', e.score, e.comments, e.id, e.path].map(csvCell).join(','),
  );
  return [COLUMNS.join(','), ...rows].join('\n') + '\n';
}

const link = (e: PostEvent) => `${e.title.replace(/[[\]|]/g, ' ')}${e.sub ? ` (r/${e.sub})` : ''}`;

/** The note body. `label` names the period, for example "2026". */
export function yearInReview(label: string, posts: PostEvent[], i: Insights): string {
  const states = postStates(posts);
  const seen = new Set<string>();
  const likedPosts = posts
    .filter((e) => e.action === 'upvote' && states.get(e.id)?.vote === 'up' && !seen.has(e.id) && seen.add(e.id))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 25);
  const lines = [
    `# Year in review ${label}`,
    '',
    `Written from the Website Usage folder. Nothing here left your computer.`,
    '',
    '## Counts',
    '',
    `- Opened: ${i.opened}`,
    `- Liked: ${i.liked}`,
    `- Disliked: ${i.disliked}`,
    `- Saved: ${i.saved}`,
    '',
    '## Liked per month',
    '',
    ...i.likedPerMonth.map(([m, n]) => `- ${m}: ${n}`),
    '',
    '## Top subreddits',
    '',
    ...(i.topSubs.length ? i.topSubs.map(([s, n]) => `- r/${s}: ${n}`) : ['- None yet']),
    '',
    '## Top link domains',
    '',
    ...(i.topDomains.length ? i.topDomains.map(([d, n]) => `- ${d}: ${n}`) : ['- None yet']),
    '',
    '## Posts you liked',
    '',
    ...(likedPosts.length ? likedPosts.map((e) => `- ${link(e)}${e.score !== undefined ? `, ${e.score} points` : ''}`) : ['- None yet']),
    '',
  ];
  return lines.join('\n');
}
